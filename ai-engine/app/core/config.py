"""Configuration settings for the ResolveIQ AI engine."""

from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

AI_ENGINE_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(AI_ENGINE_ROOT / ".env")


def _parse_float(name: str, default: float, min_val: float | None = None, max_val: float | None = None) -> float:
    raw = os.getenv(name)
    val = float(raw) if raw not in (None, "") else default
    if min_val is not None and val < min_val:
        raise ValueError(f"{name} must be >= {min_val}, got {val}")
    if max_val is not None and val > max_val:
        raise ValueError(f"{name} must be <= {max_val}, got {val}")
    return val


def _parse_int(name: str, default: int, min_val: int = 0) -> int:
    raw = os.getenv(name)
    val = int(raw) if raw not in (None, "") else default
    if val < min_val:
        raise ValueError(f"{name} must be >= {min_val}, got {val}")
    return val


@dataclass(frozen=True)
class Settings:
    """Immutable runtime configuration loaded from environment variables."""

    app_name: str
    app_version: str
    host: str
    port: int
    llm_provider: str
    llm_model: str
    llm_api_key: str
    llm_base_url: str
    llm_timeout_seconds: float
    llm_max_retries: int
    embedding_provider: str
    embedding_model: str
    embedding_api_key: str
    embedding_base_url: str
    duplicate_similarity_threshold: float
    log_level: str

    @property
    def llm_configured(self) -> bool:
        return bool(self.llm_api_key.strip())

    @property
    def embedding_configured(self) -> bool:
        if self.embedding_provider == "sentence_transformers":
            return True
        return bool(self.embedding_api_key.strip())


def load_settings() -> Settings:
    """Build a fresh Settings instance from current environment variables."""
    llm_provider = (os.getenv("LLM_PROVIDER") or "gemini").strip().lower()
    gemini_key = (os.getenv("GEMINI_API_KEY") or "").strip()
    llm_api_key = (os.getenv("LLM_API_KEY") or "").strip()
    if not llm_api_key and llm_provider == "gemini":
        llm_api_key = gemini_key

    embedding_provider = (os.getenv("EMBEDDING_PROVIDER") or "gemini").strip().lower()
    embedding_api_key = (os.getenv("EMBEDDING_API_KEY") or "").strip()
    if not embedding_api_key:
        if embedding_provider == llm_provider and llm_api_key:
            embedding_api_key = llm_api_key
        elif embedding_provider == "gemini":
            embedding_api_key = gemini_key or llm_api_key

    return Settings(
        app_name="ResolveIQ AI Engine",
        app_version="1.0.0",
        host=(os.getenv("AI_ENGINE_HOST") or "0.0.0.0").strip(),
        port=_parse_int("AI_ENGINE_PORT", 8001, min_val=1),
        llm_provider=llm_provider,
        llm_model=(os.getenv("LLM_MODEL") or "gemini-3.5-flash-lite").strip(),
        llm_api_key=llm_api_key,
        llm_base_url=(os.getenv("LLM_BASE_URL") or "").strip().rstrip("/"),
        llm_timeout_seconds=_parse_float("LLM_TIMEOUT_SECONDS", 9.0, min_val=0.1),
        llm_max_retries=_parse_int("LLM_MAX_RETRIES", 1, min_val=0),
        embedding_provider=embedding_provider,
        embedding_model=(os.getenv("EMBEDDING_MODEL") or "gemini-embedding-001").strip(),
        embedding_api_key=embedding_api_key,
        embedding_base_url=(os.getenv("EMBEDDING_BASE_URL") or "").strip().rstrip("/"),
        duplicate_similarity_threshold=_parse_float(
            "DUPLICATE_SIMILARITY_THRESHOLD", 0.80, min_val=0.0, max_val=1.0
        ),
        log_level=(os.getenv("LOG_LEVEL") or "INFO").strip().upper(),
    )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached runtime settings."""
    return load_settings()
