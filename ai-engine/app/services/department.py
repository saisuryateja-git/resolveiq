"""Configurable department taxonomy and normalization logic."""

from __future__ import annotations

import re
from dataclasses import dataclass

from app.schemas.analysis import DepartmentId


@dataclass(frozen=True)
class DepartmentRule:
    """Metadata describing a routable department."""

    id: DepartmentId
    label: str
    scope: str
    aliases: tuple[str, ...]


DEFAULT_DEPARTMENTS: tuple[DepartmentRule, ...] = (
    DepartmentRule(
        id=DepartmentId.FACILITIES,
        label="Facilities",
        scope="Water supply, electricity, plumbing, HVAC, elevators, building repairs, campus transport/shuttles.",
        aliases=(
            "facilities",
            "facility",
            "maintenance",
            "utilities",
            "plumbing",
            "electrical",
            "infrastructure",
            "transport",
            "transportation",
            "shuttle",
            "bus",
            "parking",
            "fleet",
        ),
    ),
    DepartmentRule(
        id=DepartmentId.HOSTEL_ADMINISTRATION,
        label="Hostel Administration",
        scope="Hostel room allocation, mess/dining quality, curfew/wardens, laundry, hostel operations.",
        aliases=("hostel_administration", "hostel", "hostel_admin", "dormitory", "mess", "housing", "warden"),
    ),
    DepartmentRule(
        id=DepartmentId.ACADEMIC_OFFICE,
        label="Academic Office",
        scope="Course registration, exam scheduling, grading, faculty/timetables, library resources.",
        aliases=(
            "academic_office",
            "academics",
            "academic",
            "examination",
            "exams",
            "faculty",
            "library",
            "registrar",
        ),
    ),
    DepartmentRule(
        id=DepartmentId.SECURITY,
        label="Security",
        scope="Unauthorized access, theft, ID checks, CCTV, lighting safety hazards, emergencies.",
        aliases=("security", "campus_security", "safety", "surveillance", "guard"),
    ),
    DepartmentRule(
        id=DepartmentId.ADMINISTRATION,
        label="Administration",
        scope="General administration, tuition fees, refunds, hostel deposits, billing, student welfare/policies.",
        aliases=(
            "administration",
            "admin",
            "finance",
            "accounts",
            "billing",
            "fees",
            "accounting",
            "payroll",
            "welfare",
            "student_affairs",
        ),
    ),
    DepartmentRule(
        id=DepartmentId.SANITATION,
        label="Sanitation",
        scope="Cleanliness, washroom hygiene, waste disposal, housekeeping, pest control.",
        aliases=("sanitation", "cleanliness", "housekeeping", "hygiene", "waste", "cleaning", "janitorial"),
    ),
    DepartmentRule(
        id=DepartmentId.IT_SUPPORT,
        label="IT Support",
        scope="Wi-Fi, network outages, LMS/portal logins, lab computers, projectors, campus email.",
        aliases=("it_support", "it", "it_infrastructure", "tech_support", "network", "wifi", "software", "portal"),
    ),
    DepartmentRule(
        id=DepartmentId.OTHER,
        label="Other",
        scope="Ambiguous, cross-departmental, or uncategorized complaints needing human triage.",
        aliases=("other", "unknown", "ambiguous", "unclear", "general", "triage"),
    ),
)

_ALIAS_MAP: dict[str, DepartmentId] = {}
for _rule in DEFAULT_DEPARTMENTS:
    _ALIAS_MAP[_rule.id.value] = _rule.id
    for _alias in _rule.aliases:
        _ALIAS_MAP[re.sub(r"[^a-z0-9]+", "_", _alias.lower()).strip("_")] = _rule.id


def format_department_prompt_block(rules: tuple[DepartmentRule, ...] = DEFAULT_DEPARTMENTS) -> str:
    """Format configurable department taxonomy for LLM prompt injection."""
    return "\n".join(f'- "{rule.id.value}" ({rule.label}): {rule.scope}' for rule in rules)


def normalize_department(raw: object) -> tuple[DepartmentId, bool]:
    """Map raw LLM department output to a valid backend DepartmentId.

    Returns (department_id, is_uncertain_fallback). When raw text is ambiguous
    or unrecognized, falls back to DepartmentId.OTHER instead of inventing one.
    """
    if isinstance(raw, DepartmentId):
        return raw, raw == DepartmentId.OTHER
    if not isinstance(raw, str) or not raw.strip():
        return DepartmentId.OTHER, True

    key = re.sub(r"[^a-z0-9]+", "_", raw.strip().lower()).strip("_")
    mapped = _ALIAS_MAP.get(key)
    if mapped is not None:
        return mapped, mapped == DepartmentId.OTHER
    return DepartmentId.OTHER, True
