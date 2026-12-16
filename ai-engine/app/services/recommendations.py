"""Validation and sanitization for AI-recommended next actions."""

from __future__ import annotations

import re

_LEADING_BULLET_RE = re.compile(r"^\s*(?:[-*•]+|\d+[.)])\s*")
_ALREADY_DONE_PREFIXES = (
    "i have ",
    "we have ",
    "has been ",
    "have been ",
    "completed ",
    "resolved ",
    "assigned ",
    "approved ",
)


def sanitize_recommendations(raw_actions: object, *, max_items: int = 6) -> list[str]:
    """Clean, deduplicate, and enforce advisory phrasing on recommended actions."""
    if not isinstance(raw_actions, list):
        raise ValueError("recommended_actions must be a list of strings.")

    cleaned: list[str] = []
    seen: set[str] = set()

    for item in raw_actions:
        text = _LEADING_BULLET_RE.sub("", str(item)).strip()
        if not text:
            continue

        lowered = text.lower()
        for prefix in _ALREADY_DONE_PREFIXES:
            if lowered.startswith(prefix):
                text = f"Recommend action: {text[len(prefix):].strip()}"
                break

        dedupe_key = text.lower().rstrip(".")
        if dedupe_key in seen:
            continue
        seen.add(dedupe_key)
        cleaned.append(text)
        if len(cleaned) >= max_items:
            break

    if not cleaned:
        raise ValueError("recommended_actions must include at least one actionable recommendation.")
    return cleaned
