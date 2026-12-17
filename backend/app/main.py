"""ScienceNet FastAPI application.

`create_app()` wires everything together: shared objects (lifespan), CORS, the mapping of
service errors to HTTP responses, and the routers. Run with `uvicorn app.main:app`.
"""

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import Settings
from app.db import Base, create_engine, create_sessionmaker
from app.routers import apod, collections, health, images, search
from app.services.apod import ApodService
from app.services.errors import ServiceError
from app.services.media import MediaService
from app.services.nasa_images import NasaImagesClient
from app.services.translation import LocalModel, TranslationService

logger = logging.getLogger("app")

USER_AGENT = "ScienceNet/1.0 (FastAPI backend)"


def create_app(settings: Settings | None = None) -> FastAPI:
    """Build the application. Tests pass their own `settings`; otherwise they come from the environment."""
    settings = settings or Settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        """Startup: create tables and the shared objects. Shutdown: close HTTP and DB connections."""
        engine = create_engine(settings.database_url)
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

        async with httpx.AsyncClient(
            timeout=httpx.Timeout(settings.http_timeout_seconds),
            follow_redirects=True,
            headers={"User-Agent": USER_AGENT},
        ) as http:
            media = MediaService(http, settings.media_cache_dir)
            media.ensure_dirs()
            # Endpoints reach these objects through the dependencies in `app.deps`.
            app.state.settings = settings
            app.state.engine = engine
            app.state.sessionmaker = create_sessionmaker(engine)
            app.state.http = http
            app.state.nasa = NasaImagesClient(http, settings.nasa_images_base_url)
            app.state.apod = ApodService(http, settings.nasa_apod_url, settings.nasa_api_key)
            app.state.media = media
            app.state.translation = TranslationService(
                app.state.sessionmaker, LocalModel(settings.translation_model_dir)
            )
            try:
                yield
            finally:
                await engine.dispose()

    app = FastAPI(
        title="ScienceNet API",
        version="1.0.0",
        description="Cache-first proxy over NASA Image Library and APOD with images/collections CRUD.",
        lifespan=lifespan,
    )

    # Let the frontend, served from a different origin, call the API from the browser.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Services raise ServiceError subclasses; this turns them into `{"detail": ...}` responses.
    @app.exception_handler(ServiceError)
    async def _service_error_handler(_request: Request, exc: ServiceError) -> JSONResponse:
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})

    for module in (health, search, apod, images, collections):
        app.include_router(module.router, prefix="/api")

    return app


# The instance uvicorn imports.
app = create_app()
