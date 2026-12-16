"""Pydantic input schema for natural-language complaints."""

from __future__ import annotations

from pydantic import BaseModel, Field, field_validator


class ComplaintInput(BaseModel):
    """Incoming complaint payload submitted by the backend for AI analysis."""

    title: str = Field(..., min_length=1, max_length=300, description="Short complaint title.")
    description: str = Field(..., min_length=1, max_length=8000, description="Detailed complaint narrative.")
    location: str | None = Field(default=None, max_length=300, description="Optional incident location.")

    @field_validator("title", "description", mode="before")
    @classmethod
    def _strip_required_text(cls, value: object) -> object:
        if isinstance(value, str):
            cleaned = value.strip()
            if not cleaned:
                raise ValueError("Field cannot be empty or whitespace only.")
            return cleaned
        return value

    @field_validator("location", mode="before")
    @classmethod
    def _normalize_optional_location(cls, value: object) -> object:
        if isinstance(value, str):
            cleaned = value.strip()
            return cleaned or None
        return value
