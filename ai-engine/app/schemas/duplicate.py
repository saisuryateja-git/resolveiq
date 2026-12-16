"""Pydantic schemas for semantic duplicate complaint detection."""

from __future__ import annotations

from pydantic import BaseModel, Field, field_validator, model_validator


class ExistingComplaintInput(BaseModel):
    """Complaint record (with optional precomputed embedding) supplied by backend."""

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

    @field_validator("location", mode="before")
    @classmethod
    def _normalize_location(cls, value: object) -> object:
        if isinstance(value, str):
            cleaned = value.strip()
            return cleaned or None
        return value

    @field_validator("embedding")
    @classmethod
    def _validate_embedding(cls, value: list[float] | None) -> list[float] | None:
        if value is not None and len(value) == 0:
            raise ValueError("Precomputed embedding cannot be empty.")
        return value


class DuplicateDetectionRequest(BaseModel):
    """Payload for POST /detect-duplicates supporting nested complaint or flat fields."""

    complaint: ExistingComplaintInput | None = None
    title: str | None = Field(default=None, min_length=1, max_length=300)
    description: str | None = Field(default=None, min_length=1, max_length=8000)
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
    def _strip_optional_required(cls, value: object) -> object:
        if isinstance(value, str):
            cleaned = value.strip()
            if not cleaned:
                raise ValueError("Field cannot be empty or whitespace only.")
            return cleaned
        return value

    @field_validator("location", mode="before")
    @classmethod
    def _normalize_location(cls, value: object) -> object:
        if isinstance(value, str):
            cleaned = value.strip()
            return cleaned or None
        return value

    @model_validator(mode="after")
    def _ensure_target_complaint(self) -> DuplicateDetectionRequest:
        if self.complaint is None and (not self.title or not self.description):
            raise ValueError("Provide either 'complaint' or both 'title' and 'description'.")
        return self

    @property
    def target_id(self) -> str | None:
        return self.complaint.id if self.complaint is not None else None

    @property
    def target_title(self) -> str:
        return self.complaint.title if self.complaint is not None else (self.title or "")

    @property
    def target_description(self) -> str:
        return self.complaint.description if self.complaint is not None else (self.description or "")

    @property
    def target_location(self) -> str | None:
        return self.complaint.location if self.complaint is not None else self.location


class DuplicateMatch(BaseModel):
    """Single candidate duplicate match returned for backend/admin review."""

    complaint_id: str
    similarity: float = Field(..., ge=0.0, le=1.0)
    is_potential_duplicate: bool


class DuplicateDetectionResponse(BaseModel):
    """Response payload for POST /detect-duplicates."""

    matches: list[DuplicateMatch] = Field(default_factory=list)
