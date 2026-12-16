"""Pydantic schemas for semantic duplicate complaint detection."""

from __future__ import annotations

from pydantic import BaseModel, Field, field_validator


class ExistingComplaintInput(BaseModel):
    """Existing complaint record (with optional precomputed embedding) supplied by backend."""

    id: str = Field(..., min_length=1, max_length=128)
    title: str = Field(..., min_length=1, max_length=300)
    description: str = Field(..., min_length=1, max_length=8000)
    location: str | None = Field(default=None, max_length=300)
    embedding: list[float] | None = Field(
        default=None,
        description="Optional precomputed embedding vector supplied by the backend.",
    )

    @field_validator("id", "title", "description", mode="before")
    @classmethod
    def _strip_required(cls, value: object) -> object:
        if isinstance(value, str):
            cleaned = value.strip()
            if not cleaned:
                raise ValueError("Field cannot be empty or whitespace only.")
            return cleaned
        return value

    @field_validator("embedding")
    @classmethod
    def _validate_embedding(cls, value: list[float] | None) -> list[float] | None:
        if value is not None and len(value) == 0:
            raise ValueError("Precomputed embedding cannot be empty.")
        return value


class DuplicateDetectionRequest(BaseModel):
    """Payload for POST /detect-duplicates."""

    title: str = Field(..., min_length=1, max_length=300)
    description: str = Field(..., min_length=1, max_length=8000)
    location: str | None = Field(default=None, max_length=300)
    existing_complaints: list[ExistingComplaintInput] = Field(default_factory=list)
    threshold: float | None = Field(
        default=None,
        ge=0.0,
        le=1.0,
        description="Optional cosine similarity threshold override in [0.0, 1.0].",
    )

    @field_validator("title", "description", mode="before")
    @classmethod
    def _strip_required(cls, value: object) -> object:
        if isinstance(value, str):
            cleaned = value.strip()
            if not cleaned:
                raise ValueError("Field cannot be empty or whitespace only.")
            return cleaned
        return value


class DuplicateMatch(BaseModel):
    """Single candidate duplicate match returned for backend/admin review."""

    complaint_id: str
    similarity: float = Field(..., ge=-1.0, le=1.0)
    is_potential_duplicate: bool


class DuplicateDetectionResponse(BaseModel):
    """Response payload for POST /detect-duplicates."""

    matches: list[DuplicateMatch] = Field(default_factory=list)
