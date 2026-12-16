"""Unit tests for department routing, priority normalization, recommendations, and cosine similarity."""

from __future__ import annotations

import pytest

from app.core.exceptions import EmbeddingServiceError
from app.schemas.analysis import DepartmentId, PriorityLevel
from app.services.department import normalize_department
from app.services.duplicate_detection import cosine_similarity
from app.services.priority import normalize_priority
from app.services.recommendations import sanitize_recommendations


def test_department_normalization_and_uncertainty_fallback() -> None:
    assert normalize_department("Facilities") == (DepartmentId.FACILITIES, False)
    assert normalize_department("IT Support") == (DepartmentId.IT_SUPPORT, False)
    assert normalize_department("Hostel Administration") == (DepartmentId.HOSTEL_ADMINISTRATION, False)
    assert normalize_department("something_ambiguous") == (DepartmentId.OTHER, True)
    assert normalize_department("") == (DepartmentId.OTHER, True)


def test_priority_normalization() -> None:
    assert normalize_priority("Low") == PriorityLevel.LOW
    assert normalize_priority("MEDIUM") == PriorityLevel.MEDIUM
    assert normalize_priority("high") == PriorityLevel.HIGH
    assert normalize_priority("critical") == PriorityLevel.CRITICAL
    with pytest.raises(ValueError):
        normalize_priority("urgent_asap")


def test_recommendations_sanitization_strips_bullets_and_rewrites_claims() -> None:
    raw = [
        "1. Inspect the water supply system",
        "- Inspect the water supply system.",
        "We have resolved the valve issue",
        "2) Notify hostel administration",
    ]
    cleaned = sanitize_recommendations(raw)
    assert cleaned[0] == "Inspect the water supply system"
    assert cleaned[1].startswith("Recommend action:")
    assert cleaned[2] == "Notify hostel administration"
    assert len(cleaned) == 3


def test_cosine_similarity_edge_cases() -> None:
    assert cosine_similarity([1.0, 0.0], [1.0, 0.0]) == 1.0
    assert cosine_similarity([1.0, 0.0], [0.0, 1.0]) == 0.0
    assert cosine_similarity([0.0, 0.0], [1.0, 0.0]) == 0.0
    with pytest.raises(EmbeddingServiceError):
        cosine_similarity([1.0, 2.0], [1.0])
