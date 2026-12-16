import uuid

from fastapi import APIRouter, Query, status

from app.api.deps import AdminUser, CurrentUser, DbSession
from app.core.enums import AssignmentStatus
from app.schemas.assignment import (
    AssignmentCreate,
    AssignmentList,
    AssignmentOut,
    AssignmentUpdate,
)
from app.services import assignment_service

router = APIRouter(prefix="/api/assignments", tags=["assignments"])


@router.post("", response_model=AssignmentOut, status_code=status.HTTP_201_CREATED)
def create_assignment(
    payload: AssignmentCreate, admin: AdminUser, db: DbSession
) -> AssignmentOut:
    assignment = assignment_service.create_assignment(db, admin, payload)
    return AssignmentOut.model_validate(assignment)


@router.get("", response_model=AssignmentList)
def list_assignments(
    user: CurrentUser,
    db: DbSession,
    incident_id: uuid.UUID | None = None,
    status_filter: AssignmentStatus | None = Query(default=None, alias="status"),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> AssignmentList:
    items, total = assignment_service.list_assignments(
        db, user, incident_id=incident_id, status=status_filter, limit=limit, offset=offset
    )
    return AssignmentList(
        items=[AssignmentOut.model_validate(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.patch("/{assignment_id}", response_model=AssignmentOut)
def update_assignment(
    assignment_id: uuid.UUID,
    payload: AssignmentUpdate,
    admin: AdminUser,
    db: DbSession,
) -> AssignmentOut:
    assignment = assignment_service.update_assignment(db, assignment_id, admin, payload)
    return AssignmentOut.model_validate(assignment)
