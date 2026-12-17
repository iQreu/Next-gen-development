"""Application settings loaded from environment variables / `.env` (see SPEC section 3).

Every field of `Settings` can be overridden by a variable of the same name in upper case,
e.g. `NASA_API_KEY`. The defaults are enough for local development.
"""

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = "sqlite+aiosqlite:///./sciencenet.db"
    # Used for APOD only; DEMO_KEY has low request limits.
    nasa_api_key: str = "DEMO_KEY"
    nasa_images_base_url: str = "https://images-api.nasa.gov"
    nasa_apod_url: str = "https://api.nasa.gov/planetary/apod"
    # Comma separated list of allowed origins.
    cors_origins: str = "http://localhost:3000"
    # Where the media proxy keeps downloaded image files.
    media_cache_dir: str = "./media_cache"
    # Translation model installed by `python -m app.download_model`.
    translation_model_dir: str = "./models/opus-mt-en-pl"
    # Timeout of every outgoing request (NASA APIs and image files).
    http_timeout_seconds: float = 20.0

    @field_validator("nasa_images_base_url", "nasa_apod_url")
    @classmethod
    def _strip_trailing_slash(cls, value: str) -> str:
        """Let paths be appended as `{base_url}/search` without a double slash."""
        return value.strip().rstrip("/")

    @property
    def cors_origins_list(self) -> list[str]:
        """`cors_origins` split into the list expected by the CORS middleware."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]
