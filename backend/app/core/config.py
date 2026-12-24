"""All settings come from environment variables (or the .env file)."""

from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

UNSAFE_SECRETS = {"", "replace-me-with-a-long-random-value"}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql://aptivora:aptivora@localhost:5432/aptivora"
    jwt_secret: str = ""
    access_token_minutes: int = 480
    cors_origins: str = "http://localhost:5173"
    environment: str = "development"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.8-flash"
    protect_demo_accounts: bool = True
    max_upload_mb: int = 5

    @model_validator(mode="after")
    def require_a_real_secret(self):
        """Refuse to start with a missing or guessable signing secret."""
        if self.jwt_secret in UNSAFE_SECRETS or len(self.jwt_secret) < 32:
            raise ValueError(
                "JWT_SECRET must be set to a random value of at least 32 characters. "
                'Create one with: python -c "import secrets; print(secrets.token_urlsafe(48))"'
            )
        return self

    @property
    def sqlalchemy_url(self) -> str:
        """Hosts give 'postgres://' or 'postgresql://'. SQLAlchemy needs the driver name too."""
        for prefix in ("postgres://", "postgresql://"):
            if self.database_url.startswith(prefix):
                return "postgresql+psycopg://" + self.database_url[len(prefix):]
        return self.database_url

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip().rstrip("/") for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
