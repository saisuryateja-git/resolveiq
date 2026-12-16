from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    app_name: str = "ResolveIQ API"
    environment: str = "development"

    database_url: str = (
        "postgresql+psycopg2://resolveiq:resolveiq@localhost:5432/resolveiq"
    )

    jwt_secret: str = "dev-only-change-me-in-env"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 1440

    cors_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:3000,http://127.0.0.1:3000"
    )

    ai_engine_url: str = "http://127.0.0.1:8001"
    ai_connect_timeout: float = 5.0
    ai_read_timeout: float = 20.0
    ai_min_duplicate_similarity: float = 0.5
    ai_max_duplicates_candidates: int = 200

    auto_dispatch_enabled: bool = False
    seed_demo_users: bool = False
    meta_access_token: str = ""
    meta_phone_number_id: str = ""
    meta_graph_version: str = "v21.0"
    meta_dispatch_to_phone: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def meta_configured(self) -> bool:
        return bool(self.meta_access_token.strip() and self.meta_phone_number_id.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
