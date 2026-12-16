"""Pydantic output schemas for complaint analysis, priority, and department routing."""

from __future__ import annotations

import re
from enum import Enum

from pydantic import BaseModel, Field, field_validator


class PriorityLevel(str, Enum):
    """Standardized 4-tier incident priority scale."""

    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class DepartmentId(str, Enum):
    """Configurable target department identifiers."""

    FACILITIES = "facilities"
    IT_SUPPORT = "it_support"
    HOSTEL_ADMINISTRATION = "hostel_administration"
    ACADEMICS = "academics"
    TRANSPORT = "transport"
    SECURITY = "security"
    FINANCE = "finance"
    OTHER = "other"


def _to_snake_case(value: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9]+", "_", value.strip().lower()).strip("_")
    return cleaned


class AnalysisResponse(BaseModel):
    """Structured incident intelligence returned by POST /analyze."""

    category: str = Field(..., min_length=1, max_length=80)
    subcategory: str = Field(..., min_length=1, max_length=80)
    priority: PriorityLevel
    department: DepartmentId
    summary: str = Field(..., min_length=1, max_length=600)
    affected_people: int | None = Field(default=None, ge=0)
    duration: str | None = Field(default=None, max_length=120)
    recommended_actions: list[str] = Field(..., min_length=1, max_length=8)
    confidence: float = Field(..., ge=0.0, le=1.0)
    reasoning: str = Field(..., min_length=1, max_length=1000)

    @field_validator("category", "subcategory", mode="before")
    @classmethod
    def _normalize_slug(cls, value: object) -> str:
        if not isinstance(value, str):
            raise ValueError("Must be a non-empty string.")
        slug = _to_snake_case(value)
        if not slug:
            raise ValueError("Must contain alphanumeric characters.")
        return slug

    @field_validator("priority", mode="before")
    @classmethod
    def _normalize_priority(cls, value: object) -> str:
        if isinstance(value, PriorityLevel):
            return value.value
        if isinstance(value, str):
            normalized = value.strip().lower()
            if normalized in {p.value for p in PriorityLevel}:
                return normalized
        raise ValueError("Priority must be one of: low, medium, high, critical.")

    @field_validator("summary", "reasoning", mode="before")
    @classmethod
    def _strip_non_empty(cls, value: object) -> str:
        if not isinstance(value, str) or not value.strip():
            raise ValueError("Field must be a non-empty string.")
        return value.strip()

    @field_validator("duration", mode="before")
    @classmethod
    def _normalize_duration(cls, value: object) -> str | None:
        if value is None:
            return None
        if isinstance(value, str):
            cleaned = value.strip()
            if cleaned.lower() in {"", "none", "null", "unknown", "n/a"}:
                return None
            return cleaned
        return str(value)

    @field_validator("recommended_actions", mode="before")
    @classmethod
    def _validate_actions(cls, value: object) -> list[str]:
        if not isinstance(value, list):
            raise ValueError("recommended_actions must be a list of strings.")
        cleaned = [str(item).strip() for item in value if str(item).strip()]
        if not cleaned:
            raise ValueError("recommended_actions must contain at least one action.")
        return cleaned[:8]
