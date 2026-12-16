"""Runtime configuration for ResolveIQ backend."""

from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

BACKEND_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_ROOT / ".env")


@dataclass(frozen=True)
class Settings:
    app_name: str
    app_version: str
    database_url: str
    ai_engine_url: str
    meta_access_token: str
    meta_phone_number_id: str
    meta_verify_token: str
    meta_graph_version: str
    smtp_host: str
    smtp_port: int
    smtp_user: str
    smtp_password: str
    smtp_from: str

    @property
    def meta_configured(self) -> bool:
        return bool(self.meta_access_token.strip() and self.meta_phone_number_id.strip())

    @property
    def smtp_configured(self) -> bool:
        return bool(self.smtp_host.strip() and self.smtp_user.strip() and self.smtp_password.strip())


def load_settings() -> Settings:
    return Settings(
        app_name="ResolveIQ Dispatch Backend",
        app_version="1.0.0",
        database_url=(os.getenv("DATABASE_URL") or f"sqlite:///{(BACKEND_ROOT / 'resolveiq.db').as_posix()}").strip(),
        ai_engine_url=(os.getenv("AI_ENGINE_URL") or "http://127.0.0.1:8001").strip().rstrip("/"),
        meta_access_token=(os.getenv("META_ACCESS_TOKEN") or "").strip(),
        meta_phone_number_id=(os.getenv("META_PHONE_NUMBER_ID") or "").strip(),
        meta_verify_token=(os.getenv("META_VERIFY_TOKEN") or "resolveiq_verify_token").strip(),
        meta_graph_version=(os.getenv("META_GRAPH_VERSION") or "v21.0").strip(),
        smtp_host=(os.getenv("SMTP_HOST") or "").strip(),
        smtp_port=int((os.getenv("SMTP_PORT") or "587").strip()),
        smtp_user=(os.getenv("SMTP_USER") or "").strip(),
        smtp_password=(os.getenv("SMTP_PASSWORD") or "").strip(),
        smtp_from=(os.getenv("SMTP_FROM") or "resolveiq@woxsen.edu.in").strip(),
    )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return load_settings()
