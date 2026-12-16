import logging
import uuid

import httpx
from pydantic import ValidationError

from app.core.config import get_settings
from app.schemas.ai import (
    AIAnalysisPayload,
    AIDuplicateRequest,
    AIDuplicateResponse,
    AIRawMatch,
    AITextComplaint,
)

logger = logging.getLogger("resolveiq.ai")


class AIServiceError(Exception):
    """Raised when the AI engine cannot be reached or returns unusable data."""


def _make_client() -> httpx.Client:
    settings = get_settings()
    timeout = httpx.Timeout(
        settings.ai_read_timeout, connect=settings.ai_connect_timeout
    )
    return httpx.Client(timeout=timeout, base_url=settings.ai_engine_url)


def _post_json(path: str, payload: dict) -> dict:
    try:
        with _make_client() as client:
            response = client.post(path, json=payload)
        response.raise_for_status()
        data = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        logger.warning(
            "AI engine request failed endpoint=%s error=%s", path, type(exc).__name__
        )
        raise AIServiceError(f"AI engine request failed: {type(exc).__name__}") from exc

    if not isinstance(data, dict):
        logger.warning("AI engine returned non-object JSON endpoint=%s", path)
        raise AIServiceError("AI engine returned an invalid response body")
    return data


def analyze_complaint(title: str, description: str, location: str) -> AIAnalysisPayload:
    payload = {"title": title, "description": description, "location": location}
    data = _post_json("/analyze", payload)
    try:
        return AIAnalysisPayload.model_validate(data)
    except ValidationError as exc:
        logger.warning(
            "AI engine /analyze response failed validation errors=%s",
            exc.error_count(),
        )
        raise AIServiceError("AI engine returned an invalid analysis") from exc


def detect_duplicates(
    complaint: AITextComplaint, existing: list[AITextComplaint]
) -> list[AIRawMatch]:
    if not existing:
        return []
    settings = get_settings()
    request = AIDuplicateRequest(complaint=complaint, existing_complaints=existing)
    data = _post_json("/detect-duplicates", request.model_dump(mode="json"))
    try:
        parsed = AIDuplicateResponse.model_validate(data)
    except ValidationError as exc:
        logger.warning(
            "AI engine /detect-duplicates response failed validation errors=%s",
            exc.error_count(),
        )
        raise AIServiceError("AI engine returned invalid duplicate matches") from exc

    allowed = {item.id for item in existing}
    best: dict[uuid.UUID, float] = {}
    for match in parsed.matches:
        if match.complaint_id == complaint.id or match.complaint_id not in allowed:
            continue
        if match.similarity < settings.ai_min_duplicate_similarity:
            continue
        if match.similarity > best.get(match.complaint_id, -1.0):
            best[match.complaint_id] = match.similarity

    return [
        AIRawMatch(complaint_id=cid, similarity=score)
        for cid, score in sorted(best.items(), key=lambda item: item[1], reverse=True)
    ]
