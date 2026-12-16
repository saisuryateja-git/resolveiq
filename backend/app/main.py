from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from sqlalchemy import select

from app.api.routes import analytics, assignments, auth, complaints, duplicates, incidents
from app.core.config import get_settings
from app.core.enums import Role
from app.core.errors import AppError
from app.core.security import hash_password
from app.database.connection import SessionLocal, engine
from app.database.models import Base, User

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger("resolveiq")

STATUS_CODES = {
    400: "BAD_REQUEST",
    401: "NOT_AUTHENTICATED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    405: "METHOD_NOT_ALLOWED",
    409: "CONFLICT",
    422: "VALIDATION_ERROR",
    503: "AI_SERVICE_UNAVAILABLE",
}
STATUS_MESSAGES = {
    400: "The request is malformed.",
    401: "Authentication is required.",
    403: "You do not have permission to do this.",
    404: "The requested resource was not found.",
    405: "The HTTP method is not allowed for this resource.",
    409: "The request conflicts with the current state.",
    422: "The submitted data is invalid.",
    503: "A required service is unavailable.",
}


def _ensure_demo_users() -> None:
    """Seed demo student/admin accounts once when SEED_DEMO_USERS=true."""
    demo_accounts = (
        ("admin@resolveiq.com", "ResolveIQ Admin", Role.admin, "Admin@1234"),
        ("student@resolveiq.com", "Demo Student", Role.student, "Student@1234"),
    )
    with SessionLocal() as db:
        changed = False
        for email, name, role, password in demo_accounts:
            existing = db.scalar(select(User).where(User.email == email))
            if existing is None:
                db.add(
                    User(
                        email=email,
                        full_name=name,
                        role=role,
                        hashed_password=hash_password(password),
                        is_active=True,
                    )
                )
                changed = True
        if changed:
            db.commit()


def create_app() -> FastAPI:
    settings = get_settings()

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        if settings.database_url.startswith("sqlite"):
            Base.metadata.create_all(bind=engine)
        if settings.seed_demo_users:
            _ensure_demo_users()
        yield

    app = FastAPI(
        title="ResolveIQ API",
        version="1.0.0",
        description="AI-powered complaint and incident management backend.",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_origin_regex=r"https://.*\.onrender\.com",
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(AppError)
    async def app_error_handler(request: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail()})

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        fields = []
        for error in exc.errors():
            location = [
                str(part)
                for part in error.get("loc", ())
                if part not in ("body", "query", "path", "header")
            ]
            fields.append(
                {
                    "field": ".".join(location) or "body",
                    "message": str(error.get("msg", "Invalid value")),
                }
            )
        return JSONResponse(
            status_code=422,
            content={
                "detail": {
                    "code": "VALIDATION_ERROR",
                    "message": "The submitted data is invalid.",
                    "fields": fields,
                }
            },
        )

    @app.exception_handler(StarletteHTTPException)
    async def http_exception_handler(
        request: Request, exc: StarletteHTTPException
    ) -> JSONResponse:
        if isinstance(exc.detail, dict) and "code" in exc.detail:
            detail = exc.detail
        else:
            detail = {
                "code": STATUS_CODES.get(exc.status_code, "HTTP_ERROR"),
                "message": STATUS_MESSAGES.get(exc.status_code, str(exc.detail)),
            }
        return JSONResponse(status_code=exc.status_code, content={"detail": detail})

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled error on %s %s", request.method, request.url.path)
        return JSONResponse(
            status_code=500,
            content={
                "detail": {
                    "code": "INTERNAL_ERROR",
                    "message": "An unexpected error occurred.",
                }
            },
        )

    @app.get("/health", tags=["health"])
    def health() -> dict:
        return {"status": "ok"}

    app.include_router(auth.router)
    app.include_router(complaints.router)
    app.include_router(duplicates.router)
    app.include_router(incidents.router)
    app.include_router(assignments.router)
    app.include_router(analytics.router)
    return app


app = create_app()
