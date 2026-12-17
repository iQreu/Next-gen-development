"""Astronomy Picture of the Day, cache-first by date (SPEC section 5).

`ApodService.get` is the entry point. Each day is downloaded from NASA once and stored in
`images` with `nasa_id = "apod-YYYY-MM-DD"`; later requests read it from the database.
When today's picture is not published yet, the previous day is used.
"""

import logging
import time
from datetime import UTC, date, datetime, timedelta
from typing import Any

import httpx
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import utcnow
from app.models import Image, ImageSource
from app.services.errors import InvalidInputError, NotFoundError, UpstreamError, UpstreamNotFoundError
from app.services.nasa_images import TITLE_MAX
from app.services.urls import encode_url, is_http_url

logger = logging.getLogger(__name__)

APOD_FIRST_DATE = date(1995, 6, 16)
# After NASA reports "today is not published yet" we do not ask again for this long.
MISSING_TODAY_TTL_SECONDS = 600


def utc_today() -> date:
    return datetime.now(UTC).date()


def apod_nasa_id(day: date) -> str:
    """`nasa_id` under which the picture of the given day is stored."""
    return f"apod-{day.isoformat()}"


def _clean(value: Any, collapse: bool = False) -> str | None:
    """Trimmed text or None; `collapse` also squeezes line breaks and repeated spaces."""
    if not isinstance(value, str):
        return None
    value = " ".join(value.split()) if collapse else value.strip()
    return value or None


def _url(value: Any) -> str | None:
    """Encoded http(s) URL, or None when NASA sent nothing usable."""
    if not isinstance(value, str) or not value.strip():
        return None
    url = encode_url(value)
    return url if is_http_url(url) else None


def build_apod_image(day: date, payload: dict[str, Any]) -> Image:
    """Map the NASA APOD response to a new `Image` row (not added to the session yet)."""
    media_type = "video" if payload.get("media_type") == "video" else "image"
    url = _url(payload.get("url"))
    hdurl = _url(payload.get("hdurl"))
    if media_type == "video":
        thumb_url = _url(payload.get("thumbnail_url"))
        image_url = url  # the video itself (e.g. YouTube embed); /file?variant=full serves the thumbnail
    else:
        thumb_url = url
        image_url = hdurl or url
    title = _clean(payload.get("title"), collapse=True) or f"APOD {day.isoformat()}"
    now = utcnow()
    return Image(
        nasa_id=apod_nasa_id(day),
        source=ImageSource.apod,
        title=title[:TITLE_MAX],
        description=_clean(payload.get("explanation")),
        center=None,
        photographer=_clean(payload.get("copyright"), collapse=True),
        date_created=datetime(day.year, day.month, day.day, tzinfo=UTC),
        keywords=["APOD"],
        media_type=media_type,
        thumb_url=thumb_url,
        image_url=image_url,
        image_url_resolved=True,
        is_modified=False,
        created_at=now,
        updated_at=now,
    )


class ApodService:
    """APOD client combined with its database cache; one instance is shared by the whole app."""

    def __init__(self, http: httpx.AsyncClient, apod_url: str, api_key: str) -> None:
        self._http = http
        self._url = apod_url
        self._api_key = api_key
        # Day -> monotonic time until which NASA is not asked about it again.
        self._missing_until: dict[date, float] = {}

    async def _cached(self, session: AsyncSession, day: date) -> Image | None:
        """APOD of the given day from the database, if already stored."""
        return await session.scalar(select(Image).where(Image.nasa_id == apod_nasa_id(day)))

    async def _fetch(self, day: date) -> dict[str, Any]:
        """Download one day from NASA and translate failures into service errors."""
        params = {"api_key": self._api_key, "date": day.isoformat(), "thumbs": "true"}
        try:
            response = await self._http.get(self._url, params=params)
        except httpx.HTTPError as exc:
            logger.warning("APOD request failed for %s: %r", day, exc)
            raise UpstreamError("Brak połączenia z NASA APOD") from exc
        if response.status_code in (400, 404):
            raise UpstreamNotFoundError(f"Brak zdjęcia dnia APOD dla daty {day.isoformat()}")
        if response.status_code == 429:
            raise UpstreamError("Przekroczono limit zapytań do NASA APOD (klucz API). Spróbuj później.")
        if response.status_code >= 400:
            raise UpstreamError(f"NASA APOD zwróciło błąd {response.status_code}")
        try:
            payload = response.json()
        except ValueError as exc:
            raise UpstreamError("Nieprawidłowa odpowiedź NASA APOD") from exc
        if not isinstance(payload, dict):
            raise UpstreamError("Nieprawidłowa odpowiedź NASA APOD")
        return payload

    async def _get_or_fetch(self, session: AsyncSession, day: date) -> Image:
        """Database first, then NASA; a downloaded picture is stored for next time."""
        cached = await self._cached(session, day)
        if cached is not None:
            return cached
        payload = await self._fetch(day)
        image = build_apod_image(day, payload)
        session.add(image)
        try:
            await session.commit()
        except IntegrityError:
            # A concurrent request stored the same day first.
            await session.rollback()
            cached = await self._cached(session, day)
            if cached is None:
                raise
            return cached
        return image

    def _known_missing(self, day: date) -> bool:
        """True while the recent "not published yet" answer for this day is still valid."""
        until = self._missing_until.get(day)
        return until is not None and until > time.monotonic()

    async def get(self, session: AsyncSession, requested: date | None) -> Image:
        """Return the picture for `requested`, or for today (UTC) when no date is given."""
        today = utc_today()
        day = requested or today
        if day > today:
            raise InvalidInputError("Data APOD nie może być z przyszłości")
        if day < APOD_FIRST_DATE:
            raise InvalidInputError("APOD jest dostępne od 1995-06-16")
        try:
            return await self._get_for_day(session, day, today)
        except UpstreamError as exc:
            if requested is not None or isinstance(exc, UpstreamNotFoundError):
                raise
            # Default "today" request while NASA is unreachable: degrade to the newest cached APOD.
            latest = await session.scalar(
                select(Image)
                .where(Image.source == ImageSource.apod)
                .order_by(Image.nasa_id.desc())
                .limit(1)
            )
            if latest is None:
                raise
            return latest

    async def _get_for_day(self, session: AsyncSession, day: date, today: date) -> Image:
        """Get the given day; only for today, fall back to the previous day if not published yet."""
        try:
            if day == today and self._known_missing(day):
                raise UpstreamNotFoundError("APOD z dzisiaj nie jest jeszcze opublikowane")
            try:
                return await self._get_or_fetch(session, day)
            except UpstreamNotFoundError:
                if day != today:
                    raise NotFoundError(f"Brak zdjęcia dnia APOD dla daty {day.isoformat()}")
                self._missing_until[day] = time.monotonic() + MISSING_TODAY_TTL_SECONDS
                raise
        except UpstreamNotFoundError:
            # Today's APOD is not published yet (NASA works in US time): use the previous day.
            previous = day - timedelta(days=1)
            try:
                return await self._get_or_fetch(session, previous)
            except UpstreamNotFoundError as exc:
                raise NotFoundError("Brak opublikowanego zdjęcia dnia APOD") from exc
