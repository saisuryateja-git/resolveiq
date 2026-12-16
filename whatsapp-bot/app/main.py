"""FastAPI entrypoint for ResolveIQ WhatsApp Chatbot & Dispatch Backend."""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api.routes.tickets import router as tickets_router
from app.api.routes.whatsapp import router as whatsapp_router
from app.core.config import get_settings
from app.db.models import init_db

STATIC_DIR = Path(__file__).resolve().parent / "static"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Meta WhatsApp Cloud API intake, relevancy queue, department directory mailer, and plumber dispatch DB.",
        lifespan=lifespan,
    )

    if STATIC_DIR.exists():
        app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

    @app.get("/")
    async def index() -> FileResponse:
        return FileResponse(STATIC_DIR / "index.html")

    @app.get("/health", tags=["Health"])
    async def health() -> dict:
        current = get_settings()
        return {
            "status": "ok",
            "service": "resolveiq-backend",
            "version": current.app_version,
            "meta_whatsapp_configured": current.meta_configured,
            "smtp_configured": current.smtp_configured,
            "ai_engine_url": current.ai_engine_url,
        }

    app.include_router(whatsapp_router)
    app.include_router(tickets_router)
    return app


app = create_app()
