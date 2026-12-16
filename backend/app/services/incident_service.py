import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.core.enums import (
    INCIDENT_TO_COMPLAINT_STATUS,
    INCIDENT_TRANSITIONS,
    ComplaintStatus,
    Department,
    IncidentStatus,
    Priority,
    Role,
)
from app.core.errors import conflict, invalid_state, invalid_transition, not_found
from app.database.models import Complaint, Incident, StatusHistory, User, utcnow
from app.schemas.incident import IncidentCreate, IncidentOut, IncidentStatusUpdate


def _incident_query():
    return select(Incident).options(
        joinedload(Incident.complaints).joinedload(Complaint.analysis)
    )


def _to_out(incident: Incident, user: User) -> IncidentOut:
    out = IncidentOut.model_validate(incident)
    if user.role != Role.admin:
        own = [c for c in out.complaints if c.submitted_by_id == user.id]
        out = out.model_copy(update={"complaints": own})
    return out


def _load(db: Session, incident_id: uuid.UUID) -> Incident | None:
    return db.scalars(_incident_query().where(Incident.id == incident_id)).unique().first()


def list_incidents(
    db: Session,
    user: User,
    *,
    status: IncidentStatus | None = None,
    department: Department | None = None,
    priority: Priority | None = None,
    limit: int = 50,
    offset: int = 0,
) -> tuple[list[IncidentOut], int]:
    conditions = []
    if user.role != Role.admin:
        conditions.append(
            Incident.complaints.any(Complaint.submitted_by_id == user.id)
        )
    if status is not None:
        conditions.append(Incident.status == status)
    if department is not None:
        conditions.append(Incident.department == department)
    if priority is not None:
        conditions.append(Incident.priority == priority)

    total = db.scalar(select(func.count()).select_from(Incident).where(*conditions)) or 0
    rows = (
        db.scalars(
            _incident_query()
            .where(*conditions)
            .order_by(Incident.created_at.desc(), Incident.id.desc())
            .limit(limit)
            .offset(offset)
        )
        .unique()
        .all()
    )
    return [_to_out(item, user) for item in rows], total


def get_incident(db: Session, incident_id: uuid.UUID, user: User) -> IncidentOut:
    incident = _load(db, incident_id)
    if incident is None:
        raise not_found("Incident not found.")
    if user.role != Role.admin and not any(
        c.submitted_by_id == user.id for c in incident.complaints
    ):
        raise not_found("Incident not found.")
    return _to_out(incident, user)


def create_incident(db: Session, admin: User, payload: IncidentCreate) -> IncidentOut:
    found = db.scalars(
        select(Complaint)
        .options(joinedload(Complaint.analysis))
        .where(Complaint.id.in_(payload.complaint_ids))
    ).all()
    by_id = {c.id: c for c in found}
    ordered: list[Complaint] = []
    for cid in payload.complaint_ids:
        if cid not in by_id:
            raise not_found("One or more complaints were not found.")
        ordered.append(by_id[cid])

    for complaint in ordered:
        if complaint.incident_id is not None:
            raise conflict("One or more complaints are already linked to an incident.")
        if complaint.status not in (
            ComplaintStatus.submitted,
            ComplaintStatus.under_review,
        ):
            raise invalid_state(
                f"Complaint {complaint.id} cannot be added to an incident in status "
                f"'{complaint.status.value}'."
            )

    incident = Incident(
        title=payload.title,
        description=payload.description,
        category=payload.category,
        priority=payload.priority,
        department=payload.department,
        status=IncidentStatus.open,
        created_by_id=admin.id,
        approved_by_id=admin.id,
    )
    db.add(incident)
    db.flush()

    for complaint in ordered:
        old_status = complaint.status
        complaint.incident_id = incident.id
        complaint.status = ComplaintStatus.in_incident
        db.add(
            StatusHistory(
                complaint_id=complaint.id,
                from_status=old_status.value,
                to_status=ComplaintStatus.in_incident.value,
                changed_by_id=admin.id,
                note="Linked to incident",
            )
        )
    db.add(
        StatusHistory(
            incident_id=incident.id,
            from_status=None,
            to_status=IncidentStatus.open.value,
            changed_by_id=admin.id,
            note="Incident created",
        )
    )
    db.commit()
    loaded = _load(db, incident.id)
    return _to_out(loaded, admin)


def update_incident_status(
    db: Session, incident_id: uuid.UUID, admin: User, payload: IncidentStatusUpdate
) -> IncidentOut:
    incident = _load(db, incident_id)
    if incident is None:
        raise not_found("Incident not found.")

    old_status = incident.status
    new_status = payload.status
    if new_status not in INCIDENT_TRANSITIONS.get(old_status, set()):
        raise invalid_transition(
            f"Cannot change incident status from '{old_status.value}' to "
            f"'{new_status.value}'."
        )

    incident.status = new_status
    if new_status == IncidentStatus.resolved:
        incident.resolved_at = utcnow()
    elif old_status == IncidentStatus.resolved and new_status != IncidentStatus.resolved:
        incident.resolved_at = None

    db.add(
        StatusHistory(
            incident_id=incident.id,
            from_status=old_status.value,
            to_status=new_status.value,
            changed_by_id=admin.id,
            note=payload.note,
        )
    )

    complaint_status = INCIDENT_TO_COMPLAINT_STATUS[new_status]
    for complaint in incident.complaints:
        if complaint.status != complaint_status:
            prev = complaint.status
            complaint.status = complaint_status
            db.add(
                StatusHistory(
                    complaint_id=complaint.id,
                    from_status=prev.value,
                    to_status=complaint_status.value,
                    changed_by_id=admin.id,
                    note=f"Incident status changed to {new_status.value}",
                )
            )

    db.commit()
    loaded = _load(db, incident.id)
    return _to_out(loaded, admin)
