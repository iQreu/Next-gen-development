"""Client for the NASA Image and Video Library (https://images-api.nasa.gov)."""

import logging
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any
from urllib.parse import quote, unquote, urlsplit

import httpx

from app.services.errors import UpstreamError, UpstreamNotFoundError
from app.services.urls import encode_url

logger = logging.getLogger(__name__)

NASA_PAGE_SIZE = 100  # images-api.nasa.gov returns 100 items per page
LARGE_VARIANTS = ("~large", "~medium", "~orig")
LARGE_EXTENSIONS = (".jpg", ".jpeg", ".png")

TITLE_MAX = 300
CENTER_MAX = 100
PHOTOGRAPHER_MAX = 300


@dataclass(slots=True)
class NasaImageRecord:
    nasa_id: str
    title: str
    description: str | None = None
    center: str | None = None
    photographer: str | None = None
    date_created: datetime | None = None
    keywords: list[str] = field(default_factory=list)
    media_type: str = "image"
    thumb_url: str | None = None
    image_url: str | None = None


@dataclass(slots=True)
class NasaSearchPage:
    records: list[NasaImageRecord]
    total_hits: int
    raw_count: int  # items returned by NASA before filtering (used to detect the last page)


def parse_datetime(value: Any) -> datetime | None:
    if not isinstance(value, str) or not value.strip():
        return None
    text = value.strip()
    try:
        parsed = datetime.fromisoformat(text)
    except ValueError:
        try:
            parsed = datetime.fromisoformat(text[:10])
        except ValueError:
            return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=UTC)
    return parsed.astimezone(UTC)


def _clean_str(value: Any, max_length: int | None = None) -> str | None:
    if value is None:
        return None
    if not isinstance(value, str):
        value = str(value)
    value = value.strip()
    if not value:
        return None
    if max_length is not None and len(value) > max_length:
        value = value[: max_length - 1].rstrip() + "…"
    return value


def _clean_keywords(value: Any) -> list[str]:
    if isinstance(value, str):
        value = value.split(",")
    if not isinstance(value, list):
        return []
    result: list[str] = []
    for keyword in value:
        text = _clean_str(keyword, 200)
        if text and text not in result:
            result.append(text)
    return result[:100]


def derive_large_url(thumb_url: str | None) -> str | None:
    """`...~thumb.jpg` -> `...~medium.jpg` (verified lazily via the asset manifest)."""
    if thumb_url and "~thumb." in thumb_url:
        return thumb_url.replace("~thumb.", "~medium.")
    return None


def parse_item(item: dict[str, Any]) -> NasaImageRecord | None:
    data_list = item.get("data") or []
    if not data_list or not isinstance(data_list[0], dict):
        return None
    data = data_list[0]
    nasa_id = _clean_str(data.get("nasa_id"))
    if not nasa_id:
        return None

    thumb_url: str | None = None
    for link in item.get("links") or []:
        if isinstance(link, dict) and link.get("rel") == "preview" and link.get("href"):
            thumb_url = encode_url(str(link["href"]))
            break

    return NasaImageRecord(
        nasa_id=nasa_id,
        title=_clean_str(data.get("title"), TITLE_MAX) or nasa_id,
        description=_clean_str(data.get("description")),
        center=_clean_str(data.get("center"), CENTER_MAX),
        photographer=_clean_str(data.get("photographer"), PHOTOGRAPHER_MAX),
        date_created=parse_datetime(data.get("date_created")),
        keywords=_clean_keywords(data.get("keywords")),
        media_type="video" if data.get("media_type") == "video" else "image",
        thumb_url=thumb_url,
        image_url=derive_large_url(thumb_url),
    )


def parse_search_payload(payload: Any) -> NasaSearchPage:
    try:
        collection = payload["collection"]
        items = collection.get("items") or []
    except (TypeError, KeyError, AttributeError) as exc:
        raise UpstreamError("Nieprawidłowa odpowiedź NASA Image Library") from exc
    records: list[NasaImageRecord] = []
    for item in items:
        if isinstance(item, dict) and (record := parse_item(item)) is not None:
            if record.media_type == "image":
                records.append(record)
    metadata = collection.get("metadata") or {}
    total_hits = metadata.get("total_hits")
    if not isinstance(total_hits, int):
        total_hits = len(items)
    return NasaSearchPage(records=records, total_hits=total_hits, raw_count=len(items))


def pick_large_url(urls: list[str]) -> str | None:
    """Pick `~large`, then `~medium`, then `~orig` (jpg/png only) from an asset manifest."""
    candidates: list[tuple[str, str]] = []
    for url in urls:
        path = unquote(urlsplit(url).path)
        filename = path.rsplit("/", 1)[-1].lower()
        if not filename.endswith(LARGE_EXTENSIONS):
            continue
        stem = filename.rsplit(".", 1)[0]
        candidates.append((stem, url))
    for variant in LARGE_VARIANTS:
        for stem, url in candidates:
            if stem.endswith(variant):
                return url
    return None


class NasaImagesClient:
    def __init__(self, http: httpx.AsyncClient, base_url: str) -> None:
        self._http = http
        self._base_url = base_url.rstrip("/")

    async def _get_json(self, url: str, params: dict[str, Any] | None = None) -> Any:
        try:
            response = await self._http.get(url, params=params)
        except httpx.HTTPError as exc:
            logger.warning("NASA Image Library request failed: %s %r", url, exc)
            raise UpstreamError("Brak połączenia z NASA Image Library") from exc
        if response.status_code in (400, 404):
            raise UpstreamNotFoundError("NASA Image Library nie znalazła zasobu")
        if response.status_code >= 400:
            logger.warning("NASA Image Library returned %s for %s", response.status_code, url)
            raise UpstreamError(f"NASA Image Library zwróciła błąd {response.status_code}")
        try:
            return response.json()
        except ValueError as exc:
            raise UpstreamError("Nieprawidłowa odpowiedź NASA Image Library") from exc

    async def search(self, query: str, page: int = 1) -> NasaSearchPage:
        payload = await self._get_json(
            f"{self._base_url}/search",
            params={"q": query, "media_type": "image", "page": page},
        )
        return parse_search_payload(payload)

    async def asset_urls(self, nasa_id: str) -> list[str]:
        payload = await self._get_json(f"{self._base_url}/asset/{quote(nasa_id, safe='')}")
        try:
            items = payload["collection"]["items"]
        except (TypeError, KeyError) as exc:
            raise UpstreamError("Nieprawidłowy manifest zasobu NASA") from exc
        return [str(item["href"]) for item in items if isinstance(item, dict) and item.get("href")]
