"""Async LLM client wrapper supporting Gemini and OpenAI-compatible providers."""

from __future__ import annotations

import asyncio
import json
import re
from typing import Any

import httpx

from app.core.config import Settings
from app.core.exceptions import AIServiceConfigError, LLMProviderError, LLMTimeoutError, LLMValidationError
from app.core.logging import configure_logging

logger = configure_logging()

_TRANSIENT_STATUS_CODES = {429, 500, 502, 503, 504}
_CODE_FENCE_RE = re.compile(r"^```(?:json)?\s*|\s*```$", re.IGNORECASE)


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    """Parse raw model text as a JSON object, stripping markdown fences if present."""
    cleaned = _CODE_FENCE_RE.sub("", raw_text.strip()).strip()
    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        # Attempt to locate outermost JSON object in case provider added surrounding prose.
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start != -1 and end > start:
            try:
                parsed = json.loads(cleaned[start : end + 1])
            except json.JSONDecodeError as inner_exc:
                raise LLMValidationError(f"LLM returned malformed JSON: {inner_exc.msg}") from inner_exc
        else:
            raise LLMValidationError(f"LLM returned non-JSON output: {exc.msg}") from exc

    if not isinstance(parsed, dict):
        raise LLMValidationError("LLM output must be a JSON object.")
    return parsed


class LLMService:
    """Configurable async LLM transport with timeout, selective retry, and strict JSON parsing."""

    def __init__(self, settings: Settings, http_client: httpx.AsyncClient | None = None) -> None:
        self._settings = settings
        self._external_client = http_client

    async def generate_json(self, *, system_prompt: str, user_prompt: str) -> dict[str, Any]:
        """Call configured LLM provider and return parsed JSON object."""
        if not self._settings.llm_configured:
            raise AIServiceConfigError(
                "LLM API key is not configured. Set LLM_API_KEY (or GEMINI_API_KEY) in the environment."
            )

        provider = self._settings.llm_provider
        if provider not in {"gemini", "openai_compatible"}:
            raise AIServiceConfigError(f"Unsupported LLM_PROVIDER: {provider!r}")

        attempts = self._settings.llm_max_retries + 1
        last_exc: Exception | None = None

        for attempt in range(1, attempts + 1):
            try:
                raw_text = await self._dispatch_once(
                    provider=provider,
                    system_prompt=system_prompt,
                    user_prompt=user_prompt,
                )
                return _extract_json_object(raw_text)
            except (LLMTimeoutError, LLMValidationError, AIServiceConfigError):
                raise
            except LLMProviderError as exc:
                last_exc = exc
                should_retry = exc.status_code in _TRANSIENT_STATUS_CODES and attempt < attempts
                if not should_retry:
                    raise
                logger.warning("Transient LLM provider error on attempt %d/%d; retrying.", attempt, attempts)
                await asyncio.sleep(0.25 * attempt)

        assert last_exc is not None
        raise last_exc

    async def _dispatch_once(self, *, provider: str, system_prompt: str, user_prompt: str) -> str:
        if self._external_client is not None:
            return await self._send_request(self._external_client, provider, system_prompt, user_prompt)

        timeout = httpx.Timeout(self._settings.llm_timeout_seconds)
        async with httpx.AsyncClient(timeout=timeout) as client:
            return await self._send_request(client, provider, system_prompt, user_prompt)

    async def _send_request(
        self,
        client: httpx.AsyncClient,
        provider: str,
        system_prompt: str,
        user_prompt: str,
    ) -> str:
        try:
            if provider == "gemini":
                url = (
                    f"https://generativelanguage.googleapis.com/v1beta/models/"
                    f"{self._settings.llm_model}:generateContent"
                )
                headers = {
                    "Content-Type": "application/json",
                    "x-goog-api-key": self._settings.llm_api_key,
                }
                payload = {
                    "systemInstruction": {"parts": [{"text": system_prompt}]},
                    "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
                    "generationConfig": {
                        "temperature": 0.1,
                        "responseMimeType": "application/json",
                    },
                }
                response = await client.post(url, headers=headers, json=payload)
            else:
                base_url = self._settings.llm_base_url or "https://api.openai.com/v1"
                url = f"{base_url}/chat/completions"
                headers = {
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {self._settings.llm_api_key}",
                }
                payload = {
                    "model": self._settings.llm_model,
                    "temperature": 0.1,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                }
                response = await client.post(url, headers=headers, json=payload)
        except httpx.TimeoutException as exc:
            logger.error("LLM request timed out after %.1fs", self._settings.llm_timeout_seconds)
            raise LLMTimeoutError("LLM request timed out.") from exc
        except httpx.HTTPError as exc:
            logger.error("LLM HTTP transport error: %s", type(exc).__name__)
            raise LLMProviderError(f"LLM transport failure: {type(exc).__name__}", status_code=502) from exc

        if response.status_code >= 400:
            logger.error("LLM provider returned HTTP %d", response.status_code)
            mapped_status = 502 if response.status_code >= 500 else 502
            if response.status_code in _TRANSIENT_STATUS_CODES:
                raise LLMProviderError(
                    f"Upstream LLM provider returned HTTP {response.status_code}.",
                    status_code=response.status_code,
                )
            raise LLMProviderError(
                f"Upstream LLM provider rejected request with HTTP {response.status_code}.",
                status_code=mapped_status,
            )

        try:
            body = response.json()
        except ValueError as exc:
            raise LLMValidationError("Upstream LLM response was not valid JSON.") from exc

        return self._extract_text_from_provider_body(provider, body)

    @staticmethod
    def _extract_text_from_provider_body(provider: str, body: dict[str, Any]) -> str:
        if provider == "gemini":
            candidates = body.get("candidates")
            if not isinstance(candidates, list) or not candidates:
                raise LLMValidationError("Gemini response contained no candidates.")
            parts = candidates[0].get("content", {}).get("parts", [])
            text_chunks = [p.get("text", "") for p in parts if isinstance(p, dict) and p.get("text")]
            if not text_chunks:
                raise LLMValidationError("Gemini candidate contained no text parts.")
            return "\n".join(text_chunks)

        choices = body.get("choices")
        if not isinstance(choices, list) or not choices:
            raise LLMValidationError("OpenAI-compatible response contained no choices.")
        content = choices[0].get("message", {}).get("content")
        if not isinstance(content, str) or not content.strip():
            raise LLMValidationError("OpenAI-compatible choice contained empty content.")
        return content
