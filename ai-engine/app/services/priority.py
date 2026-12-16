"""Priority assessment rubric and validation helpers."""

from __future__ import annotations

from app.schemas.analysis import PriorityLevel

PRIORITY_RUBRIC: dict[PriorityLevel, str] = {
    PriorityLevel.LOW: (
        "Minor inconvenience or cosmetic issue affecting 1 person or a non-urgent request with "
        "no safety, health, or operational disruption (e.g., squeaky door, minor bulb replacement in unused corner)."
    ),
    PriorityLevel.MEDIUM: (
        "Localized functional issue affecting a few people or normal workflow with workarounds available "
        "and no immediate health/safety hazard (e.g., single classroom projector down, intermittent Wi-Fi in one room)."
    ),
    PriorityLevel.HIGH: (
        "Significant service disruption affecting a group/floor/class, recurring multi-day issue, or "
        "partial safety/security concern requiring prompt action within hours."
    ),
    PriorityLevel.CRITICAL: (
        "Severe essential-service outage (no water/power across a block), active health/safety hazard, "
        "security threat, or widespread operational halt affecting many people."
    ),
}


def format_priority_prompt_block() -> str:
    """Render the priority rubric for structured LLM reasoning."""
    lines = [
        "Assess priority strictly across these four levels using severity, affected_people, duration, "
        "health/safety implications, and operational disruption:",
    ]
    for level in (PriorityLevel.LOW, PriorityLevel.MEDIUM, PriorityLevel.HIGH, PriorityLevel.CRITICAL):
        lines.append(f'- "{level.value}": {PRIORITY_RUBRIC[level]}')
    lines.append(
        "Calibration rules: Do NOT classify every complaint as critical. Reserve 'critical' for severe "
        "outages, safety/health hazards, or large-scale disruption. Explain why the chosen priority fits "
        "in 'reasoning'. Treat 'confidence' strictly as an internal model estimate, not a verified probability."
    )
    return "\n".join(lines)


def normalize_priority(raw: object) -> PriorityLevel:
    """Normalize priority label to PriorityLevel."""
    if isinstance(raw, PriorityLevel):
        return raw
    if isinstance(raw, str):
        cleaned = raw.strip().lower()
        for level in PriorityLevel:
            if cleaned == level.value:
                return level
    raise ValueError(f"Unsupported priority value: {raw!r}")
