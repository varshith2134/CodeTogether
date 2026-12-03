import os
from functools import lru_cache

from dotenv import load_dotenv
from pydantic import BaseModel, Field

load_dotenv()


class Settings(BaseModel):
    app_name: str = Field(default_factory=lambda: os.getenv("APP_NAME", "CodeTogether API"))
    environment: str = Field(default_factory=lambda: os.getenv("ENVIRONMENT", "development"))
    debug: bool = Field(
        default_factory=lambda: os.getenv("DEBUG", "false").lower() in ("1", "true", "yes")
    )

    database_url: str = Field(
        default_factory=lambda: os.getenv(
            "DATABASE_URL",
            "postgresql+psycopg://codetogether:codetogether_dev_password@localhost:5432/codetogether",
        )
    )

    secret_key: str = Field(
        default_factory=lambda: os.getenv("SECRET_KEY", "dev-secret-key-change-in-production")
    )
    access_token_expire_minutes: int = Field(
        default_factory=lambda: int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "10080"))
    )
    cookie_name: str = Field(
        default_factory=lambda: os.getenv("COOKIE_NAME", "codetogether_session")
    )
    cookie_secure: bool = Field(
        default_factory=lambda: os.getenv("COOKIE_SECURE", "false").lower() in ("1", "true", "yes")
    )
    cookie_samesite: str = Field(default_factory=lambda: os.getenv("COOKIE_SAMESITE", "lax"))

    cors_origins_raw: str = Field(
        default_factory=lambda: os.getenv("CORS_ORIGINS", "http://localhost:3000")
    )

    leetcode_api_base_url: str = Field(
        default_factory=lambda: os.getenv(
            "LEETCODE_API_BASE_URL", "https://alfa-leetcode-api.onrender.com"
        ).rstrip("/")
    )
    leetcode_api_timeout_seconds: float = Field(
        default_factory=lambda: float(os.getenv("LEETCODE_API_TIMEOUT_SECONDS", "15.0"))
    )
    leetcode_sync_cooldown_seconds: int = Field(
        default_factory=lambda: int(os.getenv("LEETCODE_SYNC_COOLDOWN_SECONDS", "1800"))
    )
    leetcode_recent_submissions_limit: int = Field(
        default_factory=lambda: int(os.getenv("LEETCODE_RECENT_SUBMISSIONS_LIMIT", "50"))
    )

    auth_rate_limit_requests: int = Field(
        default_factory=lambda: int(os.getenv("AUTH_RATE_LIMIT_REQUESTS", "10"))
    )
    auth_rate_limit_window_seconds: int = Field(
        default_factory=lambda: int(os.getenv("AUTH_RATE_LIMIT_WINDOW_SECONDS", "60"))
    )

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins_raw.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
