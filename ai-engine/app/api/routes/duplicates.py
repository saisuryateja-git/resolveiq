"""Semantic duplicate complaint detection API route."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.schemas.duplicate import DuplicateDetectionRequest, DuplicateDetectionResponse
from app.services.duplicate_detection import DuplicateDetectionService

router = APIRouter(tags=["Duplicate Detection"])


def get_duplicate_service(settings: Settings = Depends(get_settings)) -> DuplicateDetectionService:
    """Dependency factory for DuplicateDetectionService."""
    return DuplicateDetectionService(settings)


@router.post("/detect-duplicates", response_model=DuplicateDetectionResponse)
async def detect_duplicates(
    payload: DuplicateDetectionRequest,
    service: DuplicateDetectionService = Depends(get_duplicate_service),
) -> DuplicateDetectionResponse:
    """Compare an incoming complaint against backend-supplied existing complaints/embeddings."""
    return await service.detect_duplicates(payload)
