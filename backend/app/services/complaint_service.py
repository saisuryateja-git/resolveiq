import uuid

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.enums import (
    AIAnalysisStatus,
    AssignmentStatus,
    COMPLAINT_TRANSITIONS,
    Category,
    ComplaintStatus,
    Department,
    DuplicateMatchStatus,
    IncidentStatus,
    Priority,
    Role,
)
from app.core.errors import (
    ai_unavailable,
    conflict,
    forbidden,
    invalid_state,
    invalid_transition,
    not_found,
)
from app.database.models import (
    AIAnalysis,
    Assignment,
    Complaint,
    DuplicateMatch,
    Incident,
    StatusHistory,
    User,
    utcnow,
)
from app.schemas.ai import AIAnalysisPayload, AITextComplaint
from app.schemas.complaint import (
    ComplaintCreate,
    ComplaintUpdate,
    DuplicateMatchOut,
    DuplicateMatchUpdate,
)
from app.services import ai_service, whatsapp_service
from app.services.ai_service import AIServiceError

AUTO_DISPATCH_NOTE = (
    "Auto-assigned via AI Guardrailed Autonomy (admin override enabled)"
)

AI_COMPLAINT_FIELDS = (
    "category",
    "subcategory",
    "priority",
    "department",
    "summary",
    "affected_people",
    "duration",
    "recommended_actions",
    "confidence",
    "reasoning",
)


def _base_query():
    return select(Complaint).options(joinedload(Complaint.analysis))


def _get_accessible(db: Session, complaint_id: uuid.UUID, user: User) -> Complaint:
    complaint = db.scalars(_base_query().where(Complaint.id == complaint_id)).first()
    if complaint is None:
        raise not_found("Complaint not found.")
    if user.role != Role.admin and complaint.submitted_by_id != user.id:
        # Hide ownership information from other students.
        raise not_found("Complaint not found.")
    return complaint


def _to_ai_text(complaint: Complaint) -> AITextComplaint:
    return AITextComplaint(
        id=complaint.id,
        title=complaint.title,
        description=complaint.description,
        location=complaint.location,
    )


def _store_analysis(
    db: Session, complaint: Complaint, payload: AIAnalysisPayload
) -> None:
    values = {field: getattr(payload, field) for field in AI_COMPLAINT_FIELDS}
    if complaint.analysis is None:
        analysis = AIAnalysis(complaint_id=complaint.id, **values)
        db.add(analysis)
        complaint.analysis = analysis
    else:
        for field in AI_COMPLAINT_FIELDS:
            setattr(complaint.analysis, field, values[field])
    complaint.ai_status = AIAnalysisStatus.completed


def _resolve_auto_dispatch_actor_id(db: Session, complaint: Complaint) -> uuid.UUID:
    admin = db.scalars(
        select(User)
        .where(User.role == Role.admin, User.is_active.is_(True))
        .order_by(User.created_at.asc())
    ).first()
    return admin.id if admin is not None else complaint.submitted_by_id


def _maybe_auto_dispatch(
    db: Session, complaint: Complaint, payload: AIAnalysisPayload
) -> tuple[Incident, Assignment] | None:
    settings = get_settings()
    if not (settings.auto_dispatch_enabled and payload.auto_dispatch_eligible):
        return None
    if complaint.incident_id is not None:
        return None
    if complaint.status not in (
        ComplaintStatus.submitted,
        ComplaintStatus.under_review,
    ):
        return None

    actor_id = _resolve_auto_dispatch_actor_id(db, complaint)
    incident = Incident(
        title=complaint.title[:150],
        description=complaint.description,
        category=payload.category,
        priority=payload.priority,
        department=payload.department,
        status=IncidentStatus.in_progress,
        created_by_id=actor_id,
        approved_by_id=None,
    )
    db.add(incident)
    db.flush()

    old_status = complaint.status
    complaint.incident_id = incident.id
    complaint.status = ComplaintStatus.in_incident
    db.add(
        StatusHistory(
            complaint_id=complaint.id,
            from_status=old_status.value,
            to_status=ComplaintStatus.in_incident.value,
            changed_by_id=actor_id,
            note=AUTO_DISPATCH_NOTE,
        )
    )
    db.add(
        StatusHistory(
            incident_id=incident.id,
            from_status=None,
            to_status=IncidentStatus.open.value,
            changed_by_id=actor_id,
            note=AUTO_DISPATCH_NOTE,
        )
    )
    db.add(
        StatusHistory(
            incident_id=incident.id,
            from_status=IncidentStatus.open.value,
            to_status=IncidentStatus.in_progress.value,
            changed_by_id=actor_id,
            note=AUTO_DISPATCH_NOTE,
        )
    )

    dept_label = payload.department.value.replace("_", " ").title()
    assignee_contact = settings.meta_dispatch_to_phone.strip() or None
    assignment = Assignment(
        incident_id=incident.id,
        assignee_name=f"{dept_label} On-Call Team",
        assignee_contact=assignee_contact,
        assigned_to_user_id=None,
        department=payload.department,
        notes=AUTO_DISPATCH_NOTE,
        status=AssignmentStatus.assigned,
        assigned_by_id=actor_id,
    )
    db.add(assignment)
    db.flush()
    return incident, assignment


def _notify_auto_dispatch(
    dispatched: tuple[Incident, Assignment] | None, location: str
) -> None:
    if dispatched is None:
        return
    incident, assignment = dispatched
    whatsapp_service.notify_assignment_created(
        incident_title=incident.title,
        priority=incident.priority.value,
        department=assignment.department.value,
        assignee_name=assignment.assignee_name,
        assignee_contact=assignment.assignee_contact,
        notes=assignment.notes,
        location=location,
    )


def run_analysis_best_effort(
    db: Session, complaint: Complaint
) -> tuple[Incident, Assignment] | None:
    try:
        payload = ai_service.analyze_complaint(
            complaint.title, complaint.description, complaint.location
        )
    except AIServiceError:
        if complaint.analysis is None:
            complaint.ai_status = AIAnalysisStatus.failed
        return None
    _store_analysis(db, complaint, payload)
    return _maybe_auto_dispatch(db, complaint, payload)


def create_complaint(db: Session, user: User, payload: ComplaintCreate) -> Complaint:
    complaint = Complaint(
        title=payload.title,
        description=payload.description,
        location=payload.location,
        status=ComplaintStatus.submitted,
        ai_status=AIAnalysisStatus.pending,
        submitted_by_id=user.id,
    )
    db.add(complaint)
    db.flush()
    db.add(
        StatusHistory(
            complaint_id=complaint.id,
            from_status=None,
            to_status=ComplaintStatus.submitted.value,
            changed_by_id=user.id,
            note="Complaint submitted",
        )
    )
    db.commit()

    dispatched = run_analysis_best_effort(db, complaint)
    db.commit()
    db.refresh(complaint)
    _notify_auto_dispatch(dispatched, complaint.location)
    return complaint


def list_complaints(
    db: Session,
    user: User,
    *,
    status: ComplaintStatus | None = None,
    ai_status: AIAnalysisStatus | None = None,
    priority: Priority | None = None,
    department: Department | None = None,
    incident_id: uuid.UUID | None = None,
    limit: int = 50,
    offset: int = 0,
) -> tuple[list[Complaint], int]:
    conditions = []
    if user.role != Role.admin:
        conditions.append(Complaint.submitted_by_id == user.id)
    if status is not None:
        conditions.append(Complaint.status == status)
    if ai_status is not None:
        conditions.append(Complaint.ai_status == ai_status)
    if incident_id is not None:
        conditions.append(Complaint.incident_id == incident_id)
    if priority is not None:
        conditions.append(Complaint.analysis.has(AIAnalysis.priority == priority))
    if department is not None:
        conditions.append(Complaint.analysis.has(AIAnalysis.department == department))

    total = db.scalar(select(func.count()).select_from(Complaint).where(*conditions)) or 0
    rows = db.scalars(
        _base_query()
        .where(*conditions)
        .order_by(Complaint.created_at.desc(), Complaint.id.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    return list(rows), total


def get_complaint(db: Session, complaint_id: uuid.UUID, user: User) -> Complaint:
    return _get_accessible(db, complaint_id, user)


def update_complaint(
    db: Session, complaint_id: uuid.UUID, user: User, payload: ComplaintUpdate
) -> Complaint:
    complaint = _get_accessible(db, complaint_id, user)
    data = payload.model_dump(exclude_unset=True)

    if user.role != Role.admin:
        if "status" in data:
            raise forbidden("Only administrators can change complaint status.")
        if complaint.status not in (ComplaintStatus.submitted, ComplaintStatus.under_review):
            raise invalid_state(
                "This complaint can no longer be edited in its current status."
            )

    new_status = data.pop("status", None)
    for field, value in data.items():
        if value is not None:
            setattr(complaint, field, value)

    if new_status is not None and new_status != complaint.status:
        allowed = COMPLAINT_TRANSITIONS.get(complaint.status, set())
        if new_status not in allowed:
            raise invalid_transition(
                f"Cannot change complaint status from '{complaint.status.value}' "
                f"to '{new_status.value}'."
            )
        old_status = complaint.status
        complaint.status = new_status
        db.add(
            StatusHistory(
                complaint_id=complaint.id,
                from_status=old_status.value,
                to_status=new_status.value,
                changed_by_id=user.id,
            )
        )

    db.commit()
    db.refresh(complaint)
    return complaint


def delete_complaint(db: Session, complaint_id: uuid.UUID, user: User) -> None:
    complaint = _get_accessible(db, complaint_id, user)
    if complaint.incident_id is not None:
        raise invalid_state(
            "Complaints linked to an incident cannot be deleted. Reject or close them instead."
        )
    if user.role != Role.admin:
        if complaint.status not in (ComplaintStatus.submitted, ComplaintStatus.rejected):
            raise invalid_state("Only submitted or rejected complaints can be deleted.")
    db.delete(complaint)
    db.commit()


def retry_analysis(db: Session, complaint_id: uuid.UUID, user: User) -> Complaint:
    complaint = _get_accessible(db, complaint_id, user)
    try:
        payload = ai_service.analyze_complaint(
            complaint.title, complaint.description, complaint.location
        )
    except AIServiceError:
        if complaint.analysis is None:
            complaint.ai_status = AIAnalysisStatus.failed
            db.commit()
        raise ai_unavailable()
    _store_analysis(db, complaint, payload)
    dispatched = _maybe_auto_dispatch(db, complaint, payload)
    db.commit()
    db.refresh(complaint)
    _notify_auto_dispatch(dispatched, complaint.location)
    return complaint


def detect_duplicates(
    db: Session, complaint_id: uuid.UUID, user: User
) -> list[DuplicateMatch]:
    from app.core.config import get_settings

    complaint = _get_accessible(db, complaint_id, user)
    settings = get_settings()
    candidates = db.scalars(
        select(Complaint)
        .where(
            Complaint.id != complaint.id,
            Complaint.status.notin_(
                [ComplaintStatus.rejected, ComplaintStatus.closed]
            ),
        )
        .order_by(Complaint.created_at.desc())
        .limit(settings.ai_max_duplicates_candidates)
    ).all()
    existing = [_to_ai_text(item) for item in candidates]

    try:
        matches = ai_service.detect_duplicates(_to_ai_text(complaint), existing)
    except AIServiceError:
        raise ai_unavailable("Duplicate detection is unavailable. Try again later.")

    already_present = set(
        db.scalars(
            select(DuplicateMatch.duplicate_of_id).where(
                DuplicateMatch.complaint_id == complaint.id
            )
        ).all()
    )
    for match in matches:
        if match.complaint_id in already_present:
            continue
        db.add(
            DuplicateMatch(
                complaint_id=complaint.id,
                duplicate_of_id=match.complaint_id,
                similarity=match.similarity,
                status=DuplicateMatchStatus.pending,
            )
        )
        already_present.add(match.complaint_id)
    db.commit()
    return list_duplicate_matches(db, complaint_id, user)


def _duplicate_query():
    return select(DuplicateMatch).options(
        joinedload(DuplicateMatch.duplicate_of)
    )


def list_duplicate_matches(
    db: Session, complaint_id: uuid.UUID, user: User
) -> list[DuplicateMatch]:
    _get_accessible(db, complaint_id, user)
    rows = db.scalars(
        _duplicate_query()
        .where(DuplicateMatch.complaint_id == complaint_id)
        .order_by(DuplicateMatch.similarity.desc())
    ).all()
    return list(rows)


def review_duplicate_match(
    db: Session, match_id: uuid.UUID, admin: User, payload: DuplicateMatchUpdate
) -> DuplicateMatch:
    match = db.scalars(_duplicate_query().where(DuplicateMatch.id == match_id)).first()
    if match is None:
        raise not_found("Duplicate match not found.")
    match.status = DuplicateMatchStatus(payload.status)
    match.reviewed_by_id = admin.id
    match.reviewed_at = utcnow()
    db.commit()
    db.refresh(match)
    return match
