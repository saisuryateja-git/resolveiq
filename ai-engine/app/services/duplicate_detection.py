"""Semantic duplicate complaint detection using configurable embeddings and NumPy cosine similarity."""

from __future__ import annotations

import asyncio
from typing import Any

import httpx
import numpy as np

from app.core.config import Settings
from app.core.exceptions import AIServiceConfigError, EmbeddingServiceError
from app.core.logging import configure_logging
from app.schemas.duplicate import (
    DuplicateDetectionRequest,
    DuplicateDetectionResponse,
    DuplicateMatch,
)

logger = configure_logging()

_SENTENCE_TRANSFORMER_CACHE: dict[str, Any] = {}


def cosine_similarity(vec_a: list[float] | np.ndarray, vec_b: list[float] | np.ndarray) -> float:
    """Compute cosine similarity clamped to [0.0, 1.0], returning 0.0 for zero-norm or negative vectors."""
    a = np.asarray(vec_a, dtype=np.float64)
    b = np.asarray(vec_b, dtype=np.float64)
    if a.ndim != 1 or b.ndim != 1 or a.shape[0] != b.shape[0] or a.shape[0] == 0:
        raise EmbeddingServiceError(
            f"Incompatible embedding dimensions: {a.shape} vs {b.shape}.",
            status_code=502,
        )
    norm_a = float(np.linalg.norm(a))
    norm_b = float(np.linalg.norm(b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    score = float(np.dot(a, b) / (norm_a * norm_b))
    return max(0.0, min(1.0, round(score, 4)))


def _complaint_to_text(title: str, description: str, location: str | None) -> str:
    if location:
        return f"{title.strip()}. {description.strip()} Location: {location.strip()}."
    return f"{title.strip()}. {description.strip()}"


class DuplicateDetectionService:
    """Generates embeddings when missing, compares cosine similarity, and flags potential duplicates."""

    def __init__(self, settings: Settings, http_client: httpx.AsyncClient | None = None) -> None:
        self._settings = settings
        self._external_client = http_client

    async def detect_duplicates(self, request: DuplicateDetectionRequest) -> DuplicateDetectionResponse:
        """Compare incoming complaint against backend-supplied complaints/embeddings."""
        target_id = request.target_id
        candidates = [
            item
            for item in request.existing_complaints
            if target_id is None or item.id != target_id
        ]
        if not candidates:
            return DuplicateDetectionResponse(matches=[])

        threshold = (
            request.threshold
            if request.threshold is not None
            else self._settings.duplicate_similarity_threshold
        )

        # Determine which texts need embedding calls (reuse backend-supplied vectors where available).
        target_text = _complaint_to_text(
            request.target_title,
            request.target_description,
            request.target_location,
        )
        texts_to_embed: list[str] = [target_text]
        missing_indices: list[int] = []

        for idx, item in enumerate(candidates):
            if item.embedding is None:
                missing_indices.append(idx)
                texts_to_embed.append(_complaint_to_text(item.title, item.description, item.location))

        vectors = await self._embed_texts(texts_to_embed)
        target_vector = vectors[0]

        existing_vectors: dict[int, list[float]] = {}
        for pos, complaint_idx in enumerate(missing_indices, start=1):
            existing_vectors[complaint_idx] = vectors[pos]

        matches: list[DuplicateMatch] = []
        for idx, item in enumerate(candidates):
            vec = item.embedding if item.embedding is not None else existing_vectors[idx]
            similarity = cosine_similarity(target_vector, vec)
            matches.append(
                DuplicateMatch(
                    complaint_id=item.id,
                    similarity=similarity,
                    is_potential_duplicate=similarity >= threshold,
                )
            )

        matches.sort(key=lambda m: m.similarity, reverse=True)
        return DuplicateDetectionResponse(matches=matches)

    async def _embed_texts(self, texts: list[str]) -> list[list[float]]:
        provider = self._settings.embedding_provider
        if provider == "sentence_transformers":
            return await asyncio.to_thread(self._embed_with_sentence_transformers, texts)

        if not self._settings.embedding_configured:
            raise AIServiceConfigError(
                "Embedding API key is not configured. Set EMBEDDING_API_KEY (or LLM_API_KEY / GEMINI_API_KEY)."
            )

        if provider not in {"gemini", "openai_compatible"}:
            raise AIServiceConfigError(f"Unsupported EMBEDDING_PROVIDER: {provider!r}")

        if self._external_client is not None:
            return await self._send_embedding_request(self._external_client, provider, texts)

        timeout = httpx.Timeout(self._settings.llm_timeout_seconds)
        async with httpx.AsyncClient(timeout=timeout) as client:
            return await self._send_embedding_request(client, provider, texts)

    async def _send_embedding_request(
        self,
        client: httpx.AsyncClient,
        provider: str,
        texts: list[str],
    ) -> list[list[float]]:
        try:
            if provider == "gemini":
                model_path = self._settings.embedding_model
                if not model_path.startswith("models/"):
                    model_path = f"models/{model_path}"
                url = f"https://generativelanguage.googleapis.com/v1beta/{model_path}:batchEmbedContents"
                headers = {
                    "Content-Type": "application/json",
                    "x-goog-api-key": self._settings.embedding_api_key,
                }
                payload = {
                    "requests": [
                        {
                            "model": model_path,
                            "content": {"parts": [{"text": text}]},
                        }
                        for text in texts
                    ]
                }
                response = await client.post(url, headers=headers, json=payload)
            else:
                base_url = self._settings.embedding_base_url or "https://api.openai.com/v1"
                url = f"{base_url}/embeddings"
                headers = {
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {self._settings.embedding_api_key}",
                }
                payload = {
                    "model": self._settings.embedding_model,
                    "input": texts,
                }
                response = await client.post(url, headers=headers, json=payload)
        except httpx.TimeoutException as exc:
            logger.error("Embedding request timed out after %.1fs", self._settings.llm_timeout_seconds)
            raise EmbeddingServiceError("Embedding request timed out.", status_code=504, error_code="embedding_timeout") from exc
        except httpx.HTTPError as exc:
            logger.error("Embedding HTTP transport error: %s", type(exc).__name__)
            raise EmbeddingServiceError(f"Embedding transport failure: {type(exc).__name__}", status_code=502) from exc

        if response.status_code >= 400:
            logger.error("Embedding provider returned HTTP %d", response.status_code)
            raise EmbeddingServiceError(
                f"Embedding provider returned HTTP {response.status_code}.",
                status_code=502,
            )

        try:
            body = response.json()
        except ValueError as exc:
            raise EmbeddingServiceError("Embedding provider returned non-JSON body.", status_code=502) from exc

        return self._parse_embedding_response(provider, body, expected_count=len(texts))

    @staticmethod
    def _parse_embedding_response(provider: str, body: dict[str, Any], *, expected_count: int) -> list[list[float]]:
        if provider == "gemini":
            raw_embeddings = body.get("embeddings")
            if not isinstance(raw_embeddings, list) or len(raw_embeddings) != expected_count:
                raise EmbeddingServiceError("Unexpected Gemini embeddings count in response.", status_code=502)
            vectors = [item.get("values") for item in raw_embeddings if isinstance(item, dict)]
        else:
            raw_data = body.get("data")
            if not isinstance(raw_data, list) or len(raw_data) != expected_count:
                raise EmbeddingServiceError("Unexpected OpenAI-compatible embeddings count in response.", status_code=502)
            raw_data_sorted = sorted(raw_data, key=lambda item: item.get("index", 0))
            vectors = [item.get("embedding") for item in raw_data_sorted if isinstance(item, dict)]

        if len(vectors) != expected_count or any(not isinstance(v, list) or not v for v in vectors):
            raise EmbeddingServiceError("Embedding provider returned invalid vector data.", status_code=502)
        return [[float(x) for x in vec] for vec in vectors]

    def _embed_with_sentence_transformers(self, texts: list[str]) -> list[list[float]]:
        try:
            from sentence_transformers import SentenceTransformer
        except ImportError as exc:
            raise AIServiceConfigError(
                "sentence-transformers is not installed. Install it or use EMBEDDING_PROVIDER=gemini."
            ) from exc

        model_name = self._settings.embedding_model
        model = _SENTENCE_TRANSFORMER_CACHE.get(model_name)
        if model is None:
            model = SentenceTransformer(model_name)
            _SENTENCE_TRANSFORMER_CACHE[model_name] = model
        encoded = model.encode(texts, normalize_embeddings=True)
        return [[float(x) for x in row] for row in encoded]
