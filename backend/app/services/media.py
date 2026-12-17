"""Streaming image proxy with an on-disk cache and an SSRF allowlist (SPEC section 6, file stream).

`MediaService.respond` is the entry point and picks one of three answers:
  - host outside the allowlist: redirect, the browser downloads the file itself
  - file in the cache: stream it from disk (`_from_disk`)
  - otherwise: stream it from the source and save it on the way (`_from_upstream`, `_relay`)

A cached file is named after the SHA-256 of its URL; `<hash>.type` next to it holds the
content type. Unfinished downloads live in `.tmp`.
"""

import hashlib
import logging
import mimetypes
import os
import uuid
from collections.abc import AsyncIterator
from pathlib import Path
from urllib.parse import urljoin, urlsplit

import anyio
import httpx
from starlette.background import BackgroundTask
from starlette.responses import RedirectResponse, Response, StreamingResponse
from starlette.types import Send

from app.services.errors import NotFoundError, UpstreamError
from app.services.urls import encode_url, is_http_url, is_proxy_allowed

logger = logging.getLogger(__name__)

CHUNK_SIZE = 64 * 1024
MAX_REDIRECTS = 5
CACHE_CONTROL = "public, max-age=86400"
GENERIC_CONTENT_TYPES = {"", "application/octet-stream", "binary/octet-stream"}


class ClosingStreamingResponse(StreamingResponse):
    """StreamingResponse that always closes its async generator (e.g. when the client disconnects),
    so cleanup in the generator's `finally` runs deterministically."""

    async def stream_response(self, send: Send) -> None:
        try:
            await super().stream_response(send)
        finally:
            aclose = getattr(self.body_iterator, "aclose", None)
            if aclose is not None:
                with anyio.CancelScope(shield=True):
                    await aclose()


def _guess_type_from_url(url: str) -> str | None:
    guessed, _ = mimetypes.guess_type(urlsplit(url).path)
    return guessed


def pick_content_type(header_value: str | None, url: str) -> str:
    """Content type from the header, or guessed from the file extension if the header is generic."""
    content_type = (header_value or "").split(";", 1)[0].strip().lower()
    if content_type in GENERIC_CONTENT_TYPES:
        return _guess_type_from_url(url) or content_type or "application/octet-stream"
    return content_type


class MediaService:
    """Serves image files; one instance is shared by the whole app."""

    def __init__(self, http: httpx.AsyncClient, cache_dir: str | Path) -> None:
        self._http = http
        self._cache_dir = Path(cache_dir)
        self._tmp_dir = self._cache_dir / ".tmp"

    def ensure_dirs(self) -> None:
        """Create the cache directories and drop partial downloads left by a crashed process."""
        self._cache_dir.mkdir(parents=True, exist_ok=True)
        self._tmp_dir.mkdir(parents=True, exist_ok=True)
        for stale in self._tmp_dir.glob("*.part"):
            try:
                stale.unlink()
            except OSError:
                pass

    def cache_paths(self, url: str) -> tuple[Path, Path]:
        """Paths of the cached file and of its content type for a given URL."""
        key = hashlib.sha256(url.encode("utf-8")).hexdigest()
        return self._cache_dir / key, self._cache_dir / f"{key}.type"

    async def respond(self, url: str | None) -> Response:
        """Build the HTTP response with the file behind `url`."""
        if not url or not is_http_url(url):
            raise NotFoundError("Brak pliku dla tego zdjęcia")
        url = encode_url(url)
        if not is_proxy_allowed(url):
            # SSRF protection: never fetch arbitrary hosts server-side, let the browser do it.
            return RedirectResponse(url, status_code=307)

        data_path, type_path = self.cache_paths(url)
        if await anyio.Path(data_path).is_file():
            return await self._from_disk(url, data_path, type_path)
        return await self._from_upstream(url, data_path, type_path)

    # --- disk cache ------------------------------------------------------------------

    async def _from_disk(self, url: str, data_path: Path, type_path: Path) -> Response:
        """Response for a file that is already in the cache."""
        content_type: str | None = None
        try:
            content_type = (await anyio.Path(type_path).read_text(encoding="utf-8")).strip() or None
        except OSError:
            pass
        content_type = content_type or _guess_type_from_url(url) or "application/octet-stream"
        size = (await anyio.Path(data_path).stat()).st_size
        return ClosingStreamingResponse(
            self._iter_file(data_path),
            media_type=content_type,
            headers={
                "Cache-Control": CACHE_CONTROL,
                "Content-Length": str(size),
                "X-Media-Cache": "hit",
            },
        )

    @staticmethod
    async def _iter_file(path: Path) -> AsyncIterator[bytes]:
        """Read a file in chunks instead of loading it into memory."""
        async with await anyio.open_file(path, "rb") as file:
            while chunk := await file.read(CHUNK_SIZE):
                yield chunk

    # --- upstream --------------------------------------------------------------------

    async def _open_upstream(self, url: str) -> httpx.Response:
        """Start the download, following redirects by hand so that each target can be checked."""
        current = url
        for _ in range(MAX_REDIRECTS + 1):
            try:
                request = self._http.build_request("GET", current)
            except (httpx.InvalidURL, ValueError) as exc:  # e.g. invalid IDNA host ("xn--")
                logger.warning("Unusable media URL %s: %r", current, exc)
                if current == url:
                    raise NotFoundError("Nieprawidłowy adres pliku zdjęcia") from exc
                raise UpstreamError("Źródło zdjęcia przekierowuje na nieprawidłowy adres") from exc
            try:
                response = await self._http.send(request, stream=True, follow_redirects=False)
            except httpx.HTTPError as exc:
                logger.warning("Media upstream request failed for %s: %r", current, exc)
                raise UpstreamError("Nie udało się pobrać pliku zdjęcia ze źródła") from exc
            except (httpx.InvalidURL, ValueError) as exc:
                # httpx prepares `next_request` even with follow_redirects=False, so an
                # unparseable Location fails here (httpx closes the response first).
                logger.warning("Media upstream %s redirects to an invalid URL: %r", current, exc)
                raise UpstreamError("Źródło zdjęcia przekierowuje na nieprawidłowy adres") from exc
            if not response.is_redirect:
                return response
            location = response.headers.get("location", "")
            await response.aclose()
            try:
                current = encode_url(urljoin(current, location))
            except ValueError as exc:  # e.g. "http://[broken" in Location
                raise UpstreamError("Źródło zdjęcia przekierowuje na nieprawidłowy adres") from exc
            if not is_proxy_allowed(current):
                # Redirects are re-checked against the allowlist (no SSRF via open redirects).
                raise UpstreamError("Źródło zdjęcia przekierowuje na niedozwolony adres")
        raise UpstreamError("Zbyt wiele przekierowań przy pobieraniu zdjęcia")

    async def _from_upstream(self, url: str, data_path: Path, type_path: Path) -> Response:
        """Response for a file that has to be downloaded; only images are saved in the cache."""
        upstream = await self._open_upstream(url)
        if upstream.status_code >= 400:
            status = upstream.status_code
            await upstream.aclose()
            if status in (403, 404, 410):
                raise NotFoundError("Plik zdjęcia nie istnieje u źródła")
            raise UpstreamError(f"Źródło zdjęcia zwróciło błąd {status}")

        content_type = pick_content_type(upstream.headers.get("content-type"), url)
        headers = {"Cache-Control": CACHE_CONTROL, "X-Media-Cache": "miss"}
        expected_length: int | None = None
        # For a compressed response Content-Length is the compressed size, but we send decoded bytes.
        if "content-encoding" not in upstream.headers:
            try:
                expected_length = int(upstream.headers["content-length"])
                headers["Content-Length"] = str(expected_length)
            except (KeyError, ValueError):
                expected_length = None

        cacheable = content_type.startswith("image/")
        return ClosingStreamingResponse(
            self._relay(upstream, data_path, type_path, content_type, expected_length, cacheable),
            media_type=content_type,
            headers=headers,
            background=BackgroundTask(upstream.aclose),
        )

    async def _relay(
        self,
        upstream: httpx.Response,
        data_path: Path,
        type_path: Path,
        content_type: str,
        expected_length: int | None,
        cacheable: bool,
    ) -> AsyncIterator[bytes]:
        """Forward upstream chunks to the client while writing them to a temp file.

        The temp file is moved into the cache atomically only after a complete download;
        on any error or client disconnect it is deleted.
        """
        tmp_path = self._tmp_dir / f"{data_path.name}.{uuid.uuid4().hex}.part"
        tmp_file = None
        written = 0
        complete = False
        try:
            if cacheable:
                try:
                    tmp_file = await anyio.open_file(tmp_path, "wb")
                except OSError:
                    logger.warning("Cannot create media cache temp file %s", tmp_path)
                    tmp_file = None
            async for chunk in upstream.aiter_bytes(CHUNK_SIZE):
                written += len(chunk)
                if tmp_file is not None:
                    try:
                        await tmp_file.write(chunk)
                    except OSError:
                        logger.warning("Writing media cache failed, continuing without cache")
                        await self._discard(tmp_file, tmp_path)
                        tmp_file = None
                yield chunk
            complete = expected_length is None or written == expected_length
            if not complete:
                logger.warning(
                    "Incomplete media download for %s (%s of %s bytes)",
                    data_path.name,
                    written,
                    expected_length,
                )
        finally:
            with anyio.CancelScope(shield=True):
                await upstream.aclose()
                if tmp_file is not None:
                    if complete and written > 0:
                        await self._promote(tmp_file, tmp_path, data_path, type_path, content_type)
                    else:
                        await self._discard(tmp_file, tmp_path)

    @staticmethod
    async def _discard(tmp_file, tmp_path: Path) -> None:
        """Close and delete an unfinished temp file."""
        try:
            await tmp_file.aclose()
        except OSError:
            pass
        try:
            await anyio.Path(tmp_path).unlink(missing_ok=True)
        except OSError:
            logger.warning("Could not remove temp file %s", tmp_path)

    async def _promote(
        self, tmp_file, tmp_path: Path, data_path: Path, type_path: Path, content_type: str
    ) -> None:
        """Move a finished temp file into the cache and save its content type."""
        try:
            await tmp_file.aclose()
            await anyio.Path(type_path).write_text(content_type, encoding="utf-8")
            # os.replace is atomic on the same filesystem (.tmp lives inside the cache dir).
            await anyio.to_thread.run_sync(os.replace, tmp_path, data_path)
        except OSError as exc:
            # e.g. a concurrent download already placed the file and it is open on Windows.
            logger.info("Could not move %s into media cache: %r", tmp_path, exc)
            try:
                await anyio.Path(tmp_path).unlink(missing_ok=True)
            except OSError:
                pass
