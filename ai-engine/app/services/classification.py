"""Complaint classification, summarization, priority, department, and action analysis."""

from __future__ import annotations

import json
from typing import Any

from pydantic import ValidationError

from app.core.exceptions import LLMValidationError
from app.schemas.analysis import AnalysisResponse, DepartmentId
from app.schemas.complaint import ComplaintInput
from app.services.department import format_department_prompt_block, normalize_department
from app.services.llm_service import LLMService
from app.services.priority import format_priority_prompt_block, normalize_priority
from app.services.recommendations import sanitize_recommendations


def _build_system_prompt() -> str:
    return (
        "You are ResolveIQ's AI incident intelligence service. Analyze a natural-language complaint and "
        "return ONLY a single valid JSON object matching the exact schema below.\n\n"
        "Required JSON fields:\n"
        '- "category": short lowercase snake_case domain category (e.g., "maintenance", "it_infrastructure", "hostel", "academic", "security", "transport", "billing", "other")\n'
        '- "subcategory": short lowercase snake_case issue type (e.g., "water_supply", "wifi_outage", "plumbing")\n'
        '- "priority": one of "low", "medium", "high", "critical"\n'
        '- "department": one of "facilities", "it_support", "hostel_administration", "academics", "transport", "security", "finance", "other"\n'
        '- "summary": concise 1-sentence factual summary of the complaint\n'
        '- "affected_people": integer count if stated or clearly implied, otherwise null\n'
        '- "duration": duration string if stated (e.g., "2 days"), otherwise null\n'
        '- "recommended_actions": array of 2 to 5 specific, actionable, concise next steps for staff (never claim an action has already been performed)\n'
        '- "confidence": float between 0.0 and 1.0 reflecting classification certainty (treat as model estimate, not verified probability; lower when complaint is vague)\n'
        '- "reasoning": concise explanation of why the priority and department were selected (explicitly note uncertainty if the complaint is ambiguous)\n\n'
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
            department, is_uncertain_dept = normalize_department(raw.get("department"))
            priority = normalize_priority(raw.get("priority"))
            actions = sanitize_recommendations(raw.get("recommended_actions"))

            reasoning = str(raw.get("reasoning") or "").strip()
            if is_uncertain_dept and department == DepartmentId.OTHER and "uncertain" not in reasoning.lower() and "ambiguous" not in reasoning.lower():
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

            normalized = {
                "category": raw.get("category"),
                "subcategory": raw.get("subcategory"),
                "priority": priority.value,
                "department": department.value,
                "summary": raw.get("summary"),
                "affected_people": affected,
                "duration": raw.get("duration"),
                "recommended_actions": actions,
                "confidence": confidence,
                "reasoning": reasoning,
            }
            return AnalysisResponse.model_validate(normalized)
        except (ValidationError, ValueError, TypeError) as exc:
            raise LLMValidationError(f"LLM output failed schema validation: {exc}") from exc
