"""Domain-specific exceptions for the ResolveIQ AI engine."""

from __future__ import annotations


class AIServiceError(Exception):
    """Base error raised by the AI engine with an HTTP status mapping."""

    status_code: int = 500
    error_code: str = "ai_service_error"

    def __init__(self, message: str, *, status_code: int | None = None, error_code: str | None = None) -> None:
        super().__init__(message)
        if status_code is not None:
            self.status_code = status_code
        if error_code is not None:
            self.error_code = error_code


class AIServiceConfigError(AIServiceError):
    """Raised when required provider credentials or configuration are missing/invalid."""

    status_code = 503
    error_code = "ai_service_not_configured"


class LLMTimeoutError(AIServiceError):
    """Raised when the upstream LLM provider exceeds the configured timeout."""

    status_code = 504
    error_code = "llm_timeout"


class LLMProviderError(AIServiceError):
    """Raised when the upstream LLM provider returns an HTTP or transport failure."""

    status_code = 502
    error_code = "llm_provider_error"

    def __init__(
        self,
        message: str,
        *,
        status_code: int | None = None,
        error_code: str | None = None,
        retryable: bool = False,
    ) -> None:
        super().__init__(message, status_code=status_code, error_code=error_code)
        self.retryable = retryable


class LLMValidationError(AIServiceError):
    """Raised when raw LLM output cannot be parsed or validated against Pydantic schemas."""

    status_code = 502
    error_code = "llm_output_invalid"


class EmbeddingServiceError(AIServiceError):
    """Raised when embedding generation fails or times out."""

    status_code = 502
    error_code = "embedding_service_error"
