"""Shared fixtures: isolated app per test (temp SQLite + temp media cache), NASA fully mocked."""

from collections.abc import AsyncIterator, Iterator
from pathlib import Path
from typing import Any

import httpx
import pytest
import respx

from app.config import Settings
from app.main import create_app

NASA_IMAGES = "https://images-api.nasa.gov"
NASA_APOD = "https://api.nasa.gov/planetary/apod"
ASSETS = "https://images-assets.nasa.gov/image"


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    """Settings pointing at temporary paths; the developer's `.env` is ignored."""
    return Settings(
        _env_file=None,
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'test.db').as_posix()}",
        nasa_api_key="TEST_KEY",
        nasa_images_base_url=NASA_IMAGES,
        nasa_apod_url=NASA_APOD,
        cors_origins="http://localhost:3000",
        media_cache_dir=str(tmp_path / "media_cache"),
        translation_model_dir=str(tmp_path / "translation_model"),
        http_timeout_seconds=5,
    )


@pytest.fixture
def nasa() -> Iterator[respx.MockRouter]:
    """Every outgoing httpx request is intercepted; unmatched requests fail the test."""
    with respx.mock(assert_all_called=False, assert_all_mocked=True) as router:
        yield router


@pytest.fixture
async def app(settings: Settings, nasa: respx.MockRouter) -> AsyncIterator[Any]:
    """Application with its lifespan running, so tables and `app.state` are ready."""
    application = create_app(settings)
    async with application.router.lifespan_context(application):
        yield application


@pytest.fixture
async def client(app: Any) -> AsyncIterator[httpx.AsyncClient]:
    """HTTP client calling the app directly, without a real server."""
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as c:
        yield c


# --- NASA payload builders --------------------------------------------------------------


def nasa_item(nasa_id: str, title: str | None = None, **data: Any) -> dict[str, Any]:
    """One item of a NASA search response; keyword arguments override its fields."""
    payload = {
        "nasa_id": nasa_id,
        "title": title or f"Title {nasa_id}",
        "description": data.pop("description", f"Description of {nasa_id}"),
        "center": data.pop("center", "JPL"),
        "date_created": data.pop("date_created", "2015-07-14T00:00:00Z"),
        "keywords": data.pop("keywords", ["Moon"]),
        "media_type": data.pop("media_type", "image"),
        **data,
    }
    return {
        "href": f"{ASSETS}/{nasa_id}/collection.json",
        "data": [payload],
        "links": [
            {"href": f"{ASSETS}/{nasa_id}/{nasa_id}~thumb.jpg", "rel": "preview", "render": "image"}
        ],
    }


def nasa_search_payload(items: list[dict[str, Any]], total_hits: int | None = None) -> dict[str, Any]:
    """Full NASA search response wrapping the given items."""
    return {
        "collection": {
            "version": "1.0",
            "href": f"{NASA_IMAGES}/search",
            "items": items,
            "metadata": {"total_hits": len(items) if total_hits is None else total_hits},
        }
    }


def nasa_pages(prefix: str, total_hits: int, page_size: int = 100):
    """respx side effect serving `total_hits` items split into NASA pages of 100."""

    def handler(request: httpx.Request) -> httpx.Response:
        page = int(request.url.params.get("page", "1"))
        start = (page - 1) * page_size
        end = min(start + page_size, total_hits)
        items = [nasa_item(f"{prefix}{i:04d}") for i in range(start, max(start, end))]
        return httpx.Response(200, json=nasa_search_payload(items, total_hits))

    return handler


def mock_search(nasa: respx.MockRouter) -> respx.Route:
    """Route matching the NASA search endpoint; the test decides what it returns."""
    return nasa.route(method="GET", host="images-api.nasa.gov", path="/search")
