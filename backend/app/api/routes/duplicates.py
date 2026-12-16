import uuid

from fastapi import APIRouter

from app.api.deps import AdminUser, DbSession
from app.schemas.complaint import DuplicateMatchOut, DuplicateMatchUpdate
from app.services import complaint_service

router = APIRouter(prefix="/api/duplicates", tags=["duplicates"])


@router.patch("/{match_id}", response_model=DuplicateMatchOut)
def review_duplicate_match(
    match_id: uuid.UUID,
    payload: DuplicateMatchUpdate,
    admin: AdminUser,
    db: DbSession,
) -> DuplicateMatchOut:
    match = complaint_service.review_duplicate_match(db, match_id, admin, payload)
    return DuplicateMatchOut.model_validate(match)
