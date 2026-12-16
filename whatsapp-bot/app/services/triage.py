"""Complaint triage & relevancy scoring (AI Engine client + deterministic fallback)."""

from __future__ import annotations

from dataclasses import dataclass

import httpx

from app.core.config import get_settings

PRIORITY_WEIGHTS = {
    "critical": 0.95,
    "high": 0.80,
    "medium": 0.55,
    "low": 0.30,
}

PLUMBING_KEYWORDS = (
    "water", "leak", "leakage", "leaking", "pipe", "tap", "plumb", "plumber",
    "drain", "flush", "toilet", "bathroom", "washroom", "seepage", "overflow", "tank",
)


@dataclass(frozen=True)
class TriageResult:
    category: str
    department_id: str
    specialty: str
    priority: str
    relevancy_score: float
    summary: str
    source: str  # ai_engine | deterministic_fallback


def _detect_specialty(text: str, department_id: str) -> str:
    lowered = text.lower()
    if any(kw in lowered for kw in PLUMBING_KEYWORDS):
        return "plumbing"
    if department_id == "it_support" or any(kw in lowered for kw in ("wifi", "wi-fi", "internet", "lan", "network", "projector")):
        return "network"
    if department_id == "security" or any(kw in lowered for kw in ("theft", "guard", "cctv", "lock", "unsafe")):
        return "security"
    if department_id == "hostel_administration":
        return "hostel"
    return "general"


def _deterministic_triage(text: str) -> TriageResult:
    lowered = text.lower()
    if any(kw in lowered for kw in PLUMBING_KEYWORDS):
        dept = "facilities"
        category = "plumbing_water_leakage"
        specialty = "plumbing"
        base_score = 0.86
    elif any(kw in lowered for kw in ("wifi", "wi-fi", "internet", "network", "login", "projector")):
        dept = "it_support"
        category = "it_connectivity"
        specialty = "network"
        base_score = 0.72
    elif any(kw in lowered for kw in ("electric", "fan", "ac", "power", "light", "elevator", "lift")):
        dept = "facilities"
        category = "electrical_maintenance"
        specialty = "general"
        base_score = 0.74
    elif any(kw in lowered for kw in ("hostel", "mess", "room", "warden", "laundry")):
        dept = "hostel_administration"
        category = "hostel_operations"
        specialty = "hostel"
        base_score = 0.65
    elif any(kw in lowered for kw in ("theft", "cctv", "guard", "emergency", "fire", "unsafe")):
        dept = "security"
        category = "campus_safety"
        specialty = "security"
        base_score = 0.90
    else:
        dept = "other"
        category = "general_complaint"
        specialty = "general"
        base_score = 0.45

    if any(kw in lowered for kw in ("flood", "burst", "no water", "urgent", "emergency", "days", "20 students", "many students", "critical")):
        priority = "critical"
        score = min(0.99, round(base_score + 0.12, 3))
    elif any(kw in lowered for kw in ("leak", "leakage", "leaking", "outage", "broken", "overflow", "not working")):
        priority = "high"
        score = min(0.95, round(base_score + 0.05, 3))
    elif any(kw in lowered for kw in ("slow", "minor", "noise")):
        priority = "low"
        score = 0.32
    else:
        priority = "medium"
        score = base_score

    cleaned = " ".join(text.strip().split())
    summary = cleaned if len(cleaned) <= 140 else cleaned[:137] + "..."
    return TriageResult(
        category=category,
        department_id=dept,
        specialty=specialty,
        priority=priority,
        relevancy_score=score,
        summary=summary,
        source="deterministic_fallback",
    )


async def triage_complaint(text: str) -> TriageResult:
    """Call ResolveIQ AI Engine if available, falling back cleanly to deterministic triage."""
    settings = get_settings()
    cleaned = " ".join(text.strip().split())
    title = (cleaned[:80] or "Resident Complaint")
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                f"{settings.ai_engine_url}/analyze",
                json={"title": title, "description": cleaned},
            )
            if resp.status_code == 200:
                data = resp.json()
                dept = str(data.get("department", "other"))
                priority = str(data.get("priority", "medium")).lower()
                specialty = _detect_specialty(cleaned, dept)
                if specialty == "plumbing" and dept == "other":
                    dept = "facilities"
                weight = PRIORITY_WEIGHTS.get(priority, 0.55)
                conf = float(data.get("confidence", 0.7))
                relevancy = round(min(0.99, weight + (0.04 if specialty == "plumbing" else conf * 0.03)), 3)
                return TriageResult(
                    category=str(data.get("category", "general")),
                    department_id=dept,
                    specialty=specialty,
                    priority=priority,
                    relevancy_score=relevancy,
                    summary=str(data.get("summary") or cleaned[:140]),
                    source="ai_engine",
                )
    except Exception:
        pass

    return _deterministic_triage(text)
