import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.enums import ASSIGNMENT_TRANSITIONS, AssignmentStatus, IncidentStatus, Role
from app.core.errors import (
    invalid_state,
    invalid_transition,
    not_found,
    validation_error,
)
from app.database.models import Assignment, Complaint, Incident, StatusHistory, User, utcnow
from app.schemas.assignment import AssignmentCreate, AssignmentUpdate
from app.services import whatsapp_service


def _validate_assignee_user(db: Session, user_id: uuid.UUID | None) -> None:
    if user_id is None:
        return
    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise validation_error(
            "assigned_to_user_id must reference an active user.",
            fields=[
                {
                    "field": "assigned_to_user_id",
                    "message": "User does not exist or is inactive",
                }
            ],
        )


def create_assignment(
    db: Session, admin: User, payload: AssignmentCreate
) -> Assignment:
    incident = db.get(Incident, payload.incident_id)
    if incident is None:
        raise not_found("Incident not found.")
    if incident.status == IncidentStatus.closed:
        raise invalid_state("Cannot assign work to a closed incident.")
    _validate_assignee_user(db, payload.assigned_to_user_id)

    assignment = Assignment(
        incident_id=incident.id,
        assignee_name=payload.assignee_name,
        assignee_contact=payload.assignee_contact,
        assigned_to_user_id=payload.assigned_to_user_id,
        department=payload.department or incident.department,
        notes=payload.notes,
        status=AssignmentStatus.assigned,
        assigned_by_id=admin.id,
    )
    db.add(assignment)
    db.flush()

    if incident.status == IncidentStatus.open:
        incident.status = IncidentStatus.in_progress
        db.add(
            StatusHistory(
                incident_id=incident.id,
                from_status=IncidentStatus.open.value,
                to_status=IncidentStatus.in_progress.value,
                changed_by_id=admin.id,
                note="Assignment created",
            )
        )

    db.commit()
    db.refresh(assignment)
    whatsapp_service.notify_assignment_created(
        incident_title=incident.title,
        priority=incident.priority.value,
        department=assignment.department.value,
        assignee_name=assignment.assignee_name,
        assignee_contact=assignment.assignee_contact,
        notes=assignment.notes,
    )
    return assignment


def list_assignments(
    db: Session,
    user: User,
    *,
    incident_id: uuid.UUID | None = None,
    status: AssignmentStatus | None = None,
    limit: int = 50,
    offset: int = 0,
) -> tuple[list[Assignment], int]:
    conditions = []
    if user.role != Role.admin:
        conditions.append(
            Assignment.incident.has(
                Incident.complaints.any(Complaint.submitted_by_id == user.id)
            )
        )
    if incident_id is not None:
        conditions.append(Assignment.incident_id == incident_id)
    if status is not None:
        conditions.append(Assignment.status == status)

    total = (
        db.scalar(select(func.count()).select_from(Assignment).where(*conditions)) or 0
    )
    rows = db.scalars(
        select(Assignment)
        .where(*conditions)
        .order_by(Assignment.created_at.desc(), Assignment.id.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    return list(rows), total


def update_assignment(
    db: Session,
    assignment_id: uuid.UUID,
    admin: User,
    payload: AssignmentUpdate,
) -> Assignment:
    assignment = db.get(Assignment, assignment_id)
    if assignment is None:
        raise not_found("Assignment not found.")

    data = payload.model_dump(exclude_unset=True)

    for required_field in ("assignee_name", "department"):
        if required_field in data and data[required_field] is None:
            raise validation_error(
                f"{required_field} cannot be null.",
                fields=[{"field": required_field, "message": "Field may not be null"}],
            )

    if "assigned_to_user_id" in data:
        _validate_assignee_user(db, data["assigned_to_user_id"])

    new_status = data.pop("status", None)
    if new_status is not None and new_status != assignment.status:
        allowed = ASSIGNMENT_TRANSITIONS.get(assignment.status, set())
        if new_status not in allowed:
            raise invalid_transition(
                f"Cannot change assignment status from '{assignment.status.value}' to "
                f"'{new_status.value}'."
            )
        assignment.status = new_status
        if new_status == AssignmentStatus.completed:
            assignment.completed_at = utcnow()

    for field, value in data.items():
        setattr(assignment, field, value)

    db.commit()
    db.refresh(assignment)
    return assignment
