"""Complaint classification, summarization, priority, department, and action analysis."""

from __future__ import annotations

import json
import re
from typing import Any

from pydantic import ValidationError

from app.core.exceptions import LLMValidationError
from app.schemas.analysis import AnalysisResponse, CategoryId, DepartmentId, TriageMode
from app.schemas.complaint import ComplaintInput
from app.services.department import format_department_prompt_block, normalize_department
from app.services.llm_service import LLMService
from app.services.priority import format_priority_prompt_block, normalize_priority
from app.services.recommendations import sanitize_recommendations

_CATEGORY_DESCRIPTIONS: tuple[tuple[CategoryId, str, tuple[str, ...]], ...] = (
    (
        CategoryId.MAINTENANCE,
        "Repairs, water supply, power/electrical outages, plumbing, HVAC, equipment fixes.",
        ("maintenance", "plumbing", "electrical", "water_supply", "utilities", "repair", "hvac"),
    ),
    (
        CategoryId.SAFETY,
        "Physical hazards, fire/chemical risk, campus security, theft, unauthorized access, emergency.",
        ("safety", "security", "hazard", "emergency", "fire", "theft", "campus_security"),
    ),
    (
        CategoryId.CLEANLINESS,
        "Sanitation, washroom hygiene, waste/garbage collection, housekeeping, pests.",
        ("cleanliness", "sanitation", "hygiene", "housekeeping", "waste", "garbage", "cleaning"),
    ),
    (
        CategoryId.ACADEMICS,
        "Classes, exams, grading, faculty, library, labs, course registration.",
        ("academics", "academic", "exams", "examination", "grading", "library", "faculty", "course"),
    ),
    (
        CategoryId.ADMINISTRATION,
        "Administrative processes, billing, fees, finance, refunds, ID cards, transport coordination.",
        (
            "administration",
            "admin",
            "billing",
            "finance",
            "fees",
            "refund",
            "transport",
            "transportation",
            "registrar",
        ),
    ),
    (
        CategoryId.HOSTEL,
        "Hostel rooms, mess/dining food quality, wardens, curfew, laundry, dormitory living.",
        ("hostel", "dormitory", "mess", "dining", "housing", "room", "warden"),
    ),
    (
        CategoryId.INFRASTRUCTURE,
        "Campus Wi-Fi/IT networks, portals, buildings, roads, elevators, streetlights.",
        (
            "infrastructure",
            "it_infrastructure",
            "it",
            "it_support",
            "network",
            "wifi",
            "internet",
            "buildings",
            "roads",
        ),
    ),
    (
        CategoryId.WELFARE,
        "Student health, counseling, accessibility, scholarships/support, well-being.",
        ("welfare", "health", "medical", "counseling", "student_welfare", "accessibility"),
    ),
    (
        CategoryId.OTHER,
        "Ambiguous or uncategorized complaints not clearly matching another category.",
        ("other", "general", "unknown", "ambiguous", "unclear"),
    ),
)

_CATEGORY_ALIAS_MAP: dict[str, CategoryId] = {}
for _cat_id, _cat_desc, _cat_aliases in _CATEGORY_DESCRIPTIONS:
    _CATEGORY_ALIAS_MAP[_cat_id.value] = _cat_id
    for _alias in _cat_aliases:
        _CATEGORY_ALIAS_MAP[re.sub(r"[^a-z0-9]+", "_", _alias.lower()).strip("_")] = _cat_id


def format_category_prompt_block() -> str:
    """Format allowed category taxonomy for LLM prompt injection."""
    return "\n".join(f'- "{cid.value}": {desc}' for cid, desc, _ in _CATEGORY_DESCRIPTIONS)


def normalize_category(raw: object) -> CategoryId:
    """Map raw LLM category label onto the exact 9-value backend CategoryId enum."""
    if isinstance(raw, CategoryId):
        return raw
    if not isinstance(raw, str) or not raw.strip():
        return CategoryId.OTHER
    key = re.sub(r"[^a-z0-9]+", "_", raw.strip().lower()).strip("_")
    return _CATEGORY_ALIAS_MAP.get(key, CategoryId.OTHER)


def _build_system_prompt() -> str:
    return (
        "You are ResolveIQ's AI incident intelligence service. Analyze a natural-language complaint and "
        "return ONLY a single valid JSON object matching the exact schema below.\n\n"
        "Required JSON fields:\n"
        '- "category": MUST be exactly one of: "maintenance", "safety", "cleanliness", "academics", '
        '"administration", "hostel", "infrastructure", "welfare", "other"\n'
        '- "subcategory": short lowercase snake_case issue type, max 64 chars (e.g., "water_supply", "wifi_outage")\n'
        '- "priority": MUST be one of "low", "medium", "high", "critical"\n'
        '- "department": MUST be exactly one of: "facilities", "hostel_administration", "academic_office", '
        '"security", "administration", "sanitation", "it_support", "other"\n'
        '- "summary": concise 1-sentence factual summary (1 to 1000 chars)\n'
        '- "affected_people": non-negative integer count if stated or clearly implied, otherwise null\n'
        '- "duration": duration string if stated (max 64 chars, e.g., "2 days"), otherwise null\n'
        '- "recommended_actions": array of 2 to 5 specific, actionable, concise next steps for staff '
        "(never claim an action has already been performed)\n"
        '- "confidence": float between 0.0 and 1.0 reflecting classification certainty (treat as model estimate, '
        "not verified probability; lower when complaint is vague)\n"
        '- "reasoning": concise explanation of why the priority and department were selected '
        "(explicitly note uncertainty if the complaint is ambiguous)\n\n"
        "Category options:\n"
        f"{format_category_prompt_block()}\n\n"
        f"{format_priority_prompt_block()}\n\n"
        "Department options (use 'other' and state uncertainty in 'reasoning' if ambiguous — never invent a department):\n"
        f"{format_department_prompt_block()}\n\n"
        "Strict boundaries: Do not claim any complaint is resolved, assigned, or approved. Recommend actions only."
    )


def _build_user_prompt(complaint: ComplaintInput) -> str:
    payload = {
        "title": complaint.title,
        "description": complaint.description,
        "location": complaint.location,
    }
    return f"Analyze this complaint and return the structured JSON object:\n{json.dumps(payload, ensure_ascii=False)}"


class ComplaintAnalyzer:
    """Orchestrates LLM extraction and strict deterministic Pydantic post-validation."""

    def __init__(self, llm_service: LLMService) -> None:
        self._llm = llm_service

    async def analyze(self, complaint: ComplaintInput) -> AnalysisResponse:
        """Analyze complaint and validate structured output against AnalysisResponse."""
        raw = await self._llm.generate_json(
            system_prompt=_build_system_prompt(),
            user_prompt=_build_user_prompt(complaint),
        )
        return self._validate_and_normalize(raw)

    @staticmethod
    def _validate_and_normalize(raw: dict[str, Any]) -> AnalysisResponse:
        try:
            category = normalize_category(raw.get("category"))
            department, is_uncertain_dept = normalize_department(raw.get("department"))
            priority = normalize_priority(raw.get("priority"))
            actions = sanitize_recommendations(raw.get("recommended_actions"))

            reasoning = str(raw.get("reasoning") or "").strip()
            if (
                is_uncertain_dept
                and department == DepartmentId.OTHER
                and "uncertain" not in reasoning.lower()
                and "ambiguous" not in reasoning.lower()
            ):
                reasoning = (
                    f"{reasoning} (Department mapping is uncertain/ambiguous based on the provided details; "
                    f"routed to 'other' for human triage.)"
                ).strip()

            affected = raw.get("affected_people")
            if isinstance(affected, bool):
                affected = None
            elif isinstance(affected, str):
                affected = int(affected) if affected.strip().isdigit() else None

            confidence_raw = raw.get("confidence")
            if confidence_raw is None:
                raise ValueError("Missing confidence field.")
            confidence = round(float(confidence_raw), 4)

            auto_dispatch_eligible = (
                confidence >= 0.80
                and department != DepartmentId.OTHER
                and category != CategoryId.OTHER
            )
            triage_mode = (
                TriageMode.AUTO_ASSIGN_WITH_OVERRIDE
                if auto_dispatch_eligible
                else TriageMode.HUMAN_REVIEW_REQUIRED
            )

            normalized = {
                "category": category.value,
                "subcategory": raw.get("subcategory"),
                "priority": priority.value,
                "department": department.value,
                "summary": raw.get("summary"),
                "affected_people": affected,
                "duration": raw.get("duration"),
                "recommended_actions": actions,
                "confidence": confidence,
                "reasoning": reasoning,
                "triage_mode": triage_mode.value,
                "auto_dispatch_eligible": auto_dispatch_eligible,
            }
            return AnalysisResponse.model_validate(normalized)
        except (ValidationError, ValueError, TypeError) as exc:
            raise LLMValidationError(f"LLM output failed schema validation: {exc}") from exc
