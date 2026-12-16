"""FastAPI application entrypoint for the ResolveIQ AI Engine."""

from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.api.routes.analyze import router as analyze_router
from app.api.routes.duplicates import router as duplicates_router
from app.core.config import get_settings
from app.core.exceptions import AIServiceError
from app.core.logging import configure_logging


def create_app() -> FastAPI:
    """Construct and configure the ResolveIQ AI Engine FastAPI app."""
    settings = get_settings()
    configure_logging(settings.log_level)

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Stateless AI intelligence service for complaint classification, priority, routing, and duplicate detection.",
    )

    @app.exception_handler(AIServiceError)
    async def handle_ai_service_error(_request: Request, exc: AIServiceError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"error": exc.error_code, "detail": str(exc)},
        )

    @app.get("/health", tags=["Health"])
    async def health() -> dict:
        current = get_settings()
        return {
            "status": "ok",
            "service": "resolveiq-ai-engine",
            "version": current.app_version,
            "llm_provider": current.llm_provider,
            "llm_model": current.llm_model,
            "embedding_provider": current.embedding_provider,
            "embedding_model": current.embedding_model,
            "duplicate_similarity_threshold": current.duplicate_similarity_threshold,
            "llm_configured": current.llm_configured,
            "embedding_configured": current.embedding_configured,
        }

    app.include_router(analyze_router)
    app.include_router(duplicates_router)
    return app


app = create_app()
