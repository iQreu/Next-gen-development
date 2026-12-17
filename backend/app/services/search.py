"""Cache-first search over the NASA Image Library (SPEC section 5).

Steps of one search (`resolve_search` -> `_search_once`):
1. `validate_query` normalizes the phrase, which is the cache key in `search_queries`.
2. Phrase already known: `_serve_cached` answers from the database. It asks NASA for further
   pages only if the requested page goes past the stored results.
3. New phrase or `refresh=true`: `_fetch_first_page` gets page 1 from NASA and stores it, then
   `_serve_cached` answers.
4. NASA unavailable in step 3: a new phrase is matched against local images
   (`_like_fallback`), a known one gets the results stored earlier.
"""

import logging
from collections.abc import Sequence
from dataclasses import dataclass, field

from sqlalchemy import Select, Text, and_, cast, delete, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import utcnow
from app.models import Image, ImageSource, SearchQuery, SearchResult
from app.services.common import LIKE_ESCAPE, like_pattern, page_offset
from app.services.errors import InvalidInputError, UpstreamError
from app.services.nasa_images import NASA_PAGE_SIZE, NasaImageRecord, NasaImagesClient, NasaSearchPage

logger = logging.getLogger(__name__)

# Limit of NASA pages stored per phrase, i.e. at most 1000 results.
MAX_NASA_PAGES = 10
MAX_QUERY_LENGTH = 200

# Fields a user may edit on NASA entries; a NASA refresh never overwrites them once `is_modified`.
USER_EDITABLE_FIELDS = ("title", "description", "center", "photographer", "date_created", "keywords")

NASA_UNAVAILABLE_DETAIL = (
    "Nie udało się pobrać wyników z NASA, a w lokalnej bazie nie ma pasujących zdjęć. "
    "Spróbuj ponownie później."
)


@dataclass(slots=True)
class SearchOutcome:
    """Result of a search: one page of images plus the paging information."""

    query: str
    source: str  # "nasa" | "database" | "database+nasa" | "database-fallback"
    total: int
    page: int
    page_size: int
    has_more: bool
    # The page's rows, in order. `search()` loads them into `items`; the NDJSON stream
    # reads them from a DB cursor instead (`resolve_search()` + `session.stream_scalars`).
    items_stmt: Select[tuple[Image]]
    items: list[Image] = field(default_factory=list)


def normalize_query(q: str) -> str:
    """Lowercase, trim and collapse whitespace: the cache key in `search_queries`."""
    return " ".join(q.split()).lower()


def validate_query(q: str) -> str:
    """Return the normalized phrase, or raise when it is empty or too long."""
    qn = normalize_query(q)
    if not qn:
        raise InvalidInputError("Zapytanie nie może być puste")
    if len(qn) > MAX_QUERY_LENGTH:
        raise InvalidInputError(f"Zapytanie może mieć najwyżej {MAX_QUERY_LENGTH} znaków")
    return qn


# --- upsert ---------------------------------------------------------------------------


def _apply_record(image: Image, record: NasaImageRecord) -> bool:
    """Update an existing image with fresh NASA data; returns True if anything changed."""
    changed = False

    def assign(attr: str, value: object) -> None:
        nonlocal changed
        if getattr(image, attr) != value:
            setattr(image, attr, value)
            changed = True

    if not image.is_modified:
        for attr in USER_EDITABLE_FIELDS:
            assign(attr, getattr(record, attr))
    assign("media_type", record.media_type)
    if record.thumb_url:
        assign("thumb_url", record.thumb_url)
    if not image.image_url_resolved:
        assign("image_url", record.image_url)
    return changed


async def upsert_nasa_records(
    session: AsyncSession, records: Sequence[NasaImageRecord]
) -> list[Image]:
    """Insert or update images by `nasa_id`, preserving user-edited fields (`is_modified`)."""
    unique: dict[str, NasaImageRecord] = {}
    for record in records:
        unique.setdefault(record.nasa_id, record)
    if not unique:
        return []

    existing = {
        image.nasa_id: image
        for image in (
            await session.scalars(select(Image).where(Image.nasa_id.in_(list(unique))))
        ).all()
    }
    now = utcnow()
    images: list[Image] = []
    for nasa_id, record in unique.items():
        image = existing.get(nasa_id)
        if image is None:
            image = Image(
                nasa_id=nasa_id,
                source=ImageSource.nasa_images,
                title=record.title,
                description=record.description,
                center=record.center,
                photographer=record.photographer,
                date_created=record.date_created,
                keywords=list(record.keywords),
                media_type=record.media_type,
                thumb_url=record.thumb_url,
                image_url=record.image_url,
                image_url_resolved=False,
                is_modified=False,
                created_at=now,
                updated_at=now,
            )
            session.add(image)
        elif _apply_record(image, record):
            image.updated_at = now
        images.append(image)
    await session.flush()
    return images


# --- cached query helpers -------------------------------------------------------------


def _can_fetch_more(sq: SearchQuery) -> bool:
    """True when NASA has further pages for this query and the page limit is not reached."""
    return (
        sq.nasa_pages_fetched < MAX_NASA_PAGES
        and sq.nasa_pages_fetched * NASA_PAGE_SIZE < sq.total_hits
    )


async def _count_results(session: AsyncSession, query_id: int) -> int:
    """Number of results stored for a query."""
    return int(
        await session.scalar(
            select(func.count()).select_from(SearchResult).where(SearchResult.query_id == query_id)
        )
        or 0
    )


def _slice_stmt(query_id: int, offset: int, limit: int) -> Select[tuple[Image]]:
    """SELECT for one page of a query's images, in NASA's order."""
    return (
        select(Image)
        .join(SearchResult, SearchResult.image_id == Image.id)
        .where(SearchResult.query_id == query_id)
        .order_by(SearchResult.position)
        .offset(offset)
        .limit(limit)
    )


def _page_count(available: int, offset: int, page_size: int) -> int:
    """Rows on the requested page, given `available` rows in total."""
    return max(0, min(page_size, available - offset))


async def _append_page(
    session: AsyncSession, sq: SearchQuery, page_number: int, nasa_page: NasaSearchPage
) -> int:
    """Store one NASA page for a query; returns the number of new result rows."""
    images = await upsert_nasa_records(session, nasa_page.records)
    existing_ids = set(
        (
            await session.scalars(
                select(SearchResult.image_id).where(SearchResult.query_id == sq.id)
            )
        ).all()
    )
    max_position = await session.scalar(
        select(func.max(SearchResult.position)).where(SearchResult.query_id == sq.id)
    )
    position = -1 if max_position is None else int(max_position)
    added = 0
    for image in images:
        if image.id in existing_ids:
            continue  # NASA pages may overlap when results shift between requests
        existing_ids.add(image.id)
        position += 1
        session.add(SearchResult(query_id=sq.id, image_id=image.id, position=position))
        added += 1

    total_hits = max(nasa_page.total_hits, 0)
    if nasa_page.raw_count < NASA_PAGE_SIZE:
        # A short page is the last one, whatever total_hits claims.
        total_hits = min(total_hits, (page_number - 1) * NASA_PAGE_SIZE + nasa_page.raw_count)
    sq.total_hits = total_hits
    sq.nasa_pages_fetched = page_number
    sq.last_fetched_at = utcnow()
    await session.flush()
    return added


async def _fetch_first_page(
    session: AsyncSession, nasa: NasaImagesClient, qn: str, sq: SearchQuery | None
) -> SearchQuery:
    """Get page 1 from NASA and store it, for a new query (`sq` is None) or a refreshed one."""
    nasa_page = await nasa.search(qn, page=1)  # raises UpstreamError before any DB write
    now = utcnow()
    if sq is None:
        sq = SearchQuery(
            query=qn,
            media_type="image",
            total_hits=0,
            nasa_pages_fetched=0,
            created_at=now,
            last_fetched_at=now,
        )
        session.add(sq)
        await session.flush()
    else:
        # refresh=true: rebuild the result list starting from NASA page 1.
        await session.execute(delete(SearchResult).where(SearchResult.query_id == sq.id))
        sq.nasa_pages_fetched = 0
    await _append_page(session, sq, 1, nasa_page)
    return sq


async def _serve_cached(
    session: AsyncSession,
    nasa: NasaImagesClient,
    sq: SearchQuery,
    page: int,
    page_size: int,
    source: str,
    allow_fetch: bool,
) -> SearchOutcome:
    """Answer from the stored results, first fetching missing NASA pages if `allow_fetch`.

    `source` is the label reported to the client.
    """
    offset = page_offset(page, page_size)
    needed = offset + page_size
    cached = await _count_results(session, sq.id)
    fetch_failed = False

    if allow_fetch:
        while cached < needed and _can_fetch_more(sq):
            next_page = sq.nasa_pages_fetched + 1
            try:
                nasa_page = await nasa.search(sq.query, page=next_page)
            except UpstreamError:
                logger.warning("Could not fetch NASA page %s for %r", next_page, sq.query)
                fetch_failed = True
                break
            cached += await _append_page(session, sq, next_page, nasa_page)
            await session.commit()  # commit per page so no write lock is held across NASA calls
            if source == "database":
                source = "database+nasa"

    # Every search_results row has its image (FK with ON DELETE CASCADE), so the count
    # tells how many rows the page slice will return without loading them.
    page_count = _page_count(cached, offset, page_size)
    if fetch_failed and page_count == 0:
        raise UpstreamError(
            "Nie udało się pobrać kolejnych wyników z NASA. Spróbuj ponownie później."
        )

    more_remote = allow_fetch and not fetch_failed and _can_fetch_more(sq)
    has_more = offset + page_count < cached or more_remote
    total = cached
    if more_remote:
        total = max(cached, min(sq.total_hits, MAX_NASA_PAGES * NASA_PAGE_SIZE))
    return SearchOutcome(
        query=sq.query,
        source=source,
        total=total,
        page=page,
        page_size=page_size,
        has_more=has_more,
        items_stmt=_slice_stmt(sq.id, offset, page_size),
    )


async def _like_fallback(
    session: AsyncSession, qn: str, page: int, page_size: int
) -> SearchOutcome:
    """NASA failed and the query is not cached: match local images (every term must match)."""
    conditions = []
    for term in qn.split():
        pattern = like_pattern(term)
        conditions.append(
            or_(
                Image.title.ilike(pattern, escape=LIKE_ESCAPE),
                Image.description.ilike(pattern, escape=LIKE_ESCAPE),
                cast(Image.keywords, Text).ilike(pattern, escape=LIKE_ESCAPE),
            )
        )
    where = and_(*conditions)
    total = int(await session.scalar(select(func.count()).select_from(Image).where(where)) or 0)
    if total == 0:
        raise UpstreamError(NASA_UNAVAILABLE_DETAIL)
    offset = page_offset(page, page_size)
    return SearchOutcome(
        query=qn,
        source="database-fallback",
        total=total,
        page=page,
        page_size=page_size,
        has_more=offset + _page_count(total, offset, page_size) < total,
        items_stmt=(
            select(Image)
            .where(where)
            .order_by(Image.updated_at.desc(), Image.id.desc())
            .offset(offset)
            .limit(page_size)
        ),
    )


async def _search_once(
    session: AsyncSession,
    nasa: NasaImagesClient,
    qn: str,
    page: int,
    page_size: int,
    refresh: bool,
) -> SearchOutcome:
    """Choose between the cache, NASA and the fallback (steps 2-4 in the module docstring)."""
    sq = await session.scalar(select(SearchQuery).where(SearchQuery.query == qn))

    if sq is not None and not refresh:
        return await _serve_cached(session, nasa, sq, page, page_size, "database", allow_fetch=True)

    try:
        sq = await _fetch_first_page(session, nasa, qn, sq)
    except UpstreamError:
        if sq is None:
            return await _like_fallback(session, qn, page, page_size)
        # refresh=true but NASA is down: serve what we already have.
        return await _serve_cached(
            session, nasa, sq, page, page_size, "database-fallback", allow_fetch=False
        )
    await session.commit()
    return await _serve_cached(session, nasa, sq, page, page_size, "nasa", allow_fetch=True)


async def search(
    session: AsyncSession,
    nasa: NasaImagesClient,
    q: str,
    page: int = 1,
    page_size: int = 24,
    refresh: bool = False,
) -> SearchOutcome:
    """Cache-first search with the page's images loaded into `items`."""
    outcome = await resolve_search(session, nasa, q, page, page_size, refresh)
    outcome.items = list((await session.scalars(outcome.items_stmt)).all())
    return outcome


async def resolve_search(
    session: AsyncSession,
    nasa: NasaImagesClient,
    q: str,
    page: int = 1,
    page_size: int = 24,
    refresh: bool = False,
) -> SearchOutcome:
    """Cache-first resolution (database / NASA, counts, `has_more`) without loading the
    page's images: run `outcome.items_stmt` to get them."""
    qn = validate_query(q)
    try:
        return await _search_once(session, nasa, qn, page, page_size, refresh)
    except IntegrityError:
        # A concurrent request stored the same query / images first. Retry against the
        # now-cached state instead of failing.
        await session.rollback()
        logger.info("Concurrent insert for %r, retrying from database", qn)
        return await _search_once(session, nasa, qn, page, page_size, refresh=False)
