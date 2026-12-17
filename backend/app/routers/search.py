"""`GET /api/search` (JSON) and `GET /api/search/stream` (NDJSON).

Both use the same logic from `app.services.search`. The first returns a whole page at once,
the second sends images one by one so that the frontend can show them as they arrive.
"""

import json
import logging
from collections.abc import AsyncIterator
from typing import Annotated, Any

import anyio
from fastapi import APIRouter, Query, Request
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.deps import NasaDep, SessionDep
from app.schemas import ImageOut, SearchResponse
from app.services import search as search_service
from app.services.errors import ServiceError
from app.services.media import ClosingStreamingResponse

logger = logging.getLogger(__name__)

router = APIRouter(tags=["search"])

QueryParam = Annotated[str, Query(description="Search phrase (normalized: lowercase, trimmed)")]
PageParam = Annotated[int, Query(ge=1)]
PageSizeParam = Annotated[int, Query(ge=1, le=100)]


@router.get("/search", response_model=SearchResponse)
async def search(
    session: SessionDep,
    nasa: NasaDep,
    q: QueryParam,
    page: PageParam = 1,
    page_size: PageSizeParam = 24,
    refresh: bool = False,
) -> SearchResponse:
    outcome = await search_service.search(session, nasa, q, page, page_size, refresh)
    return SearchResponse(
        items=[ImageOut.model_validate(image) for image in outcome.items],
        total=outcome.total,
        page=outcome.page,
        page_size=outcome.page_size,
        has_more=outcome.has_more,
        query=outcome.query,
        source=outcome.source,  # type: ignore[arg-type]
    )


def _line(event: dict[str, Any]) -> bytes:
    """Encode one stream event as a single line of JSON (NDJSON)."""
    return (json.dumps(event, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")


@router.get(
    "/search/stream",
    response_class=StreamingResponse,
    responses={200: {"content": {"application/x-ndjson": {}}}},
)
async def search_stream(
    request: Request,
    nasa: NasaDep,
    q: QueryParam,
    page: PageParam = 1,
    page_size: PageSizeParam = 24,
    refresh: bool = False,
) -> StreamingResponse:
    """Same cache-first logic as `/api/search`, streamed as NDJSON events:
    `meta`, one `item` per image, `done` (or a single `error` event)."""
    search_service.validate_query(q)  # invalid input -> regular 422 before the stream starts
    sessionmaker: async_sessionmaker[AsyncSession] = request.app.state.sessionmaker

    # Opens its own session instead of SessionDep, so that it controls exactly when the
    # session is closed. Once streaming starts the status is already 200, so errors are sent
    # as an `error` event.
    async def events() -> AsyncIterator[bytes]:
        session = sessionmaker()
        try:
            try:
                outcome = await search_service.resolve_search(
                    session, nasa, q, page, page_size, refresh
                )
            except ServiceError as exc:
                yield _line({"type": "error", "detail": exc.detail})
                return
            except Exception:
                logger.exception("Search stream failed for %r", q)
                yield _line({"type": "error", "detail": "Wewnętrzny błąd serwera"})
                return

            # meta goes out as soon as the cache/NASA step is done; the items follow one
            # by one, each read from the DB cursor and serialized only when it is sent.
            yield _line(
                {
                    "type": "meta",
                    "query": outcome.query,
                    "source": outcome.source,
                    "total": outcome.total,
                    "page": outcome.page,
                    "page_size": outcome.page_size,
                    "has_more": outcome.has_more,
                }
            )
            count = 0
            try:
                rows = await session.stream_scalars(outcome.items_stmt)
                async for image in rows:
                    item = ImageOut.model_validate(image).model_dump(mode="json")
                    yield _line({"type": "item", "index": count, "item": item})
                    count += 1
            except Exception:
                logger.exception("Search stream failed after %s items for %r", count, q)
                yield _line({"type": "error", "detail": "Wewnętrzny błąd serwera"})
                return
            yield _line({"type": "done", "count": count})
        finally:
            # Also runs on client disconnect (the response closes the generator); shielded
            # so the connection is always returned to the pool.
            with anyio.CancelScope(shield=True):
                await session.close()

    return ClosingStreamingResponse(
        events(),
        media_type="application/x-ndjson",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
