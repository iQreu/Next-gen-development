"""Application settings loaded from environment variables / `.env` (see SPEC section 3)."""

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = "sqlite+aiosqlite:///./sciencenet.db"
    nasa_api_key: str = "DEMO_KEY"
    nasa_images_base_url: str = "https://images-api.nasa.gov"
    nasa_apod_url: str = "https://api.nasa.gov/planetary/apod"
    # Comma separated list of allowed origins.
    cors_origins: str = "http://localhost:3000"
    media_cache_dir: str = "./media_cache"
    http_timeout_seconds: float = 20.0

    @field_validator("nasa_images_base_url", "nasa_apod_url")
    @classmethod
    def _strip_trailing_slash(cls, value: str) -> str:
        return value.strip().rstrip("/")

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]
