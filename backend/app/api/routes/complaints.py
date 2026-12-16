import uuid

from fastapi import APIRouter, Query, status

from app.api.deps import CurrentUser, DbSession
from app.core.enums import AIAnalysisStatus, ComplaintStatus, Department, Priority
from app.schemas.complaint import (
    ComplaintCreate,
    ComplaintList,
    ComplaintOut,
    ComplaintUpdate,
    DuplicateMatchList,
    DuplicateMatchOut,
    DuplicateMatchUpdate,
)
from app.services import complaint_service

router = APIRouter(prefix="/api/complaints", tags=["complaints"])


@router.post("", response_model=ComplaintOut, status_code=status.HTTP_201_CREATED)
def create_complaint(
    payload: ComplaintCreate, user: CurrentUser, db: DbSession
) -> ComplaintOut:
    complaint = complaint_service.create_complaint(db, user, payload)
    return ComplaintOut.model_validate(complaint)


@router.get("", response_model=ComplaintList)
def list_complaints(
    user: CurrentUser,
    db: DbSession,
    status_filter: ComplaintStatus | None = Query(default=None, alias="status"),
    ai_status: AIAnalysisStatus | None = None,
    priority: Priority | None = None,
    department: Department | None = None,
    incident_id: uuid.UUID | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> ComplaintList:
    items, total = complaint_service.list_complaints(
        db,
        user,
        status=status_filter,
        ai_status=ai_status,
        priority=priority,
        department=department,
        incident_id=incident_id,
        limit=limit,
        offset=offset,
    )
    return ComplaintList(
        items=[ComplaintOut.model_validate(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@router.get("/{complaint_id}", response_model=ComplaintOut)
def get_complaint(
    complaint_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> ComplaintOut:
    complaint = complaint_service.get_complaint(db, complaint_id, user)
    return ComplaintOut.model_validate(complaint)


@router.patch("/{complaint_id}", response_model=ComplaintOut)
def update_complaint(
    complaint_id: uuid.UUID,
    payload: ComplaintUpdate,
    user: CurrentUser,
    db: DbSession,
) -> ComplaintOut:
    complaint = complaint_service.update_complaint(db, complaint_id, user, payload)
    return ComplaintOut.model_validate(complaint)


@router.delete("/{complaint_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_complaint(complaint_id: uuid.UUID, user: CurrentUser, db: DbSession) -> None:
    complaint_service.delete_complaint(db, complaint_id, user)


@router.post("/{complaint_id}/analyze", response_model=ComplaintOut)
def analyze_complaint(
    complaint_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> ComplaintOut:
    complaint = complaint_service.retry_analysis(db, complaint_id, user)
    return ComplaintOut.model_validate(complaint)


@router.post("/{complaint_id}/duplicates/detect", response_model=DuplicateMatchList)
def detect_duplicates(
    complaint_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> DuplicateMatchList:
    matches = complaint_service.detect_duplicates(db, complaint_id, user)
    return DuplicateMatchList(
        matches=[DuplicateMatchOut.model_validate(match) for match in matches]
    )


@router.get("/{complaint_id}/duplicates", response_model=DuplicateMatchList)
def list_duplicates(
    complaint_id: uuid.UUID, user: CurrentUser, db: DbSession
) -> DuplicateMatchList:
    matches = complaint_service.list_duplicate_matches(db, complaint_id, user)
    return DuplicateMatchList(
        matches=[DuplicateMatchOut.model_validate(match) for match in matches]
    )
