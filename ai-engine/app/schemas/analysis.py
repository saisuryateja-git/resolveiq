"""Pydantic output schemas for complaint analysis, priority, category, and department routing."""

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


class CategoryId(str, Enum):
    """Backend-aligned incident category identifiers."""

    MAINTENANCE = "maintenance"
    SAFETY = "safety"
    CLEANLINESS = "cleanliness"
    ACADEMICS = "academics"
    ADMINISTRATION = "administration"
    HOSTEL = "hostel"
    INFRASTRUCTURE = "infrastructure"
    WELFARE = "welfare"
    OTHER = "other"


class DepartmentId(str, Enum):
    """Backend-aligned target department identifiers."""

    FACILITIES = "facilities"
    HOSTEL_ADMINISTRATION = "hostel_administration"
    ACADEMIC_OFFICE = "academic_office"
    SECURITY = "security"
    ADMINISTRATION = "administration"
    SANITATION = "sanitation"
    IT_SUPPORT = "it_support"
    OTHER = "other"


class TriageMode(str, Enum):
    """Guardrailed autonomy routing recommendation."""

    AUTO_ASSIGN_WITH_OVERRIDE = "auto_assign_with_override"
    HUMAN_REVIEW_REQUIRED = "human_review_required"


def _to_snake_case(value: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9]+", "_", value.strip().lower()).strip("_")
    return cleaned


class AnalysisResponse(BaseModel):
    """Structured incident intelligence returned by POST /analyze."""

    category: CategoryId
    subcategory: str = Field(..., min_length=1, max_length=64)
    priority: PriorityLevel
    department: DepartmentId
    summary: str = Field(..., min_length=1, max_length=1000)
    affected_people: int | None = Field(default=None, ge=0)
    duration: str | None = Field(default=None, max_length=64)
    recommended_actions: list[str] = Field(..., min_length=1, max_length=8)
    confidence: float = Field(..., ge=0.0, le=1.0)
    reasoning: str = Field(..., min_length=1, max_length=1000)
    triage_mode: TriageMode = Field(default=TriageMode.HUMAN_REVIEW_REQUIRED)
    auto_dispatch_eligible: bool = Field(default=False)

    @field_validator("subcategory", mode="before")
    @classmethod
    def _normalize_subcategory(cls, value: object) -> str:
        if not isinstance(value, str):
            raise ValueError("subcategory must be a non-empty string.")
        slug = _to_snake_case(value)[:64].strip("_")
        if not slug:
            raise ValueError("subcategory must contain alphanumeric characters.")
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

    @field_validator("summary", mode="before")
    @classmethod
    def _normalize_summary(cls, value: object) -> str:
        if not isinstance(value, str) or not value.strip():
            raise ValueError("summary must be a non-empty string.")
        return value.strip()[:1000]

    @field_validator("reasoning", mode="before")
    @classmethod
    def _strip_non_empty(cls, value: object) -> str:
        if not isinstance(value, str) or not value.strip():
            raise ValueError("reasoning must be a non-empty string.")
        return value.strip()[:1000]

    @field_validator("duration", mode="before")
    @classmethod
    def _normalize_duration(cls, value: object) -> str | None:
        if value is None:
            return None
        if isinstance(value, str):
            cleaned = value.strip()
            if cleaned.lower() in {"", "none", "null", "unknown", "n/a"}:
                return None
            return cleaned[:64]
        return str(value).strip()[:64] or None

    @field_validator("recommended_actions", mode="before")
    @classmethod
    def _validate_actions(cls, value: object) -> list[str]:
        if not isinstance(value, list):
            raise ValueError("recommended_actions must be a list of strings.")
        cleaned = [str(item).strip() for item in value if str(item).strip()]
        if not cleaned:
            raise ValueError("recommended_actions must contain at least one action.")
        return cleaned[:8]
