"""Image CRUD and lazy resolution of the large NASA image URL.

User entries can be edited completely. For NASA/APOD entries only the metadata can be edited,
and the first edit sets `is_modified`, which protects it from being overwritten by NASA data.
"""

import logging

from sqlalchemy import delete, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import utcnow
from app.models import CollectionItem, Image, ImageSource, ImageTranslation, SearchResult
from app.schemas import ImageCreate, ImagePatch, ImagePut
from app.services.common import LIKE_ESCAPE, like_pattern, page_offset
from app.services.errors import InvalidInputError, NotFoundError, UpstreamError, UpstreamNotFoundError
from app.services.nasa_images import NasaImagesClient, pick_large_url
from app.services.urls import encode_url

logger = logging.getLogger(__name__)

IMAGE_NOT_FOUND = "Nie znaleziono zdjęcia"

# Fields editable on every image, and those editable only on images added by the user.
COMMON_EDITABLE = ("title", "description", "keywords", "center", "photographer", "date_created")
USER_ONLY_EDITABLE = ("image_url", "thumb_url")


async def get_image_or_404(session: AsyncSession, image_id: int) -> Image:
    image = await session.get(Image, image_id)
    if image is None:
        raise NotFoundError(IMAGE_NOT_FOUND)
    return image


async def list_images(
    session: AsyncSession,
    page: int,
    page_size: int,
    source: ImageSource | None = None,
    q: str | None = None,
) -> tuple[list[Image], int]:
    """One page of the library, recently changed first, and the total number of matches.

    Every word of `q` must occur in the title or the description.
    """
    conditions = []
    if source is not None:
        conditions.append(Image.source == source)
    if q:
        for term in q.split():
            pattern = like_pattern(term)
            conditions.append(
                or_(
                    Image.title.ilike(pattern, escape=LIKE_ESCAPE),
                    Image.description.ilike(pattern, escape=LIKE_ESCAPE),
                )
            )
    total = int(
        await session.scalar(select(func.count()).select_from(Image).where(*conditions)) or 0
    )
    stmt = (
        select(Image)
        .where(*conditions)
        .order_by(Image.updated_at.desc(), Image.id.desc())
        .offset(page_offset(page, page_size))
        .limit(page_size)
    )
    return list((await session.scalars(stmt)).all()), total


async def create_image(session: AsyncSession, data: ImageCreate) -> Image:
    """Store an image added by the user."""
    now = utcnow()
    image = Image(
        nasa_id=None,
        source=ImageSource.user,
        title=data.title,
        description=data.description,
        center=data.center,
        photographer=data.photographer,
        date_created=data.date_created,
        keywords=list(data.keywords),
        media_type="image",
        thumb_url=data.thumb_url,
        image_url=data.image_url,
        image_url_resolved=True,
        is_modified=False,
        created_at=now,
        updated_at=now,
    )
    session.add(image)
    await session.commit()
    return image


def _apply_changes(image: Image, changes: dict[str, object]) -> None:
    """Shared by PUT and PATCH: copy the allowed fields to the image and mark it as changed."""
    is_user = image.source == ImageSource.user
    allowed = COMMON_EDITABLE + (USER_ONLY_EDITABLE if is_user else ())
    # URL fields of NASA/APOD entries are not editable and silently ignored.
    applied = {key: value for key, value in changes.items() if key in allowed}

    if is_user and "image_url" in applied and not applied["image_url"]:
        raise InvalidInputError("Pole image_url jest wymagane dla zdjęć dodanych przez użytkownika")
    if "keywords" in applied and applied["keywords"] is None:
        applied["keywords"] = []

    if not applied:
        return
    for key, value in applied.items():
        setattr(image, key, list(value) if key == "keywords" else value)  # type: ignore[arg-type]
    if not is_user:
        image.is_modified = True
    image.updated_at = utcnow()


async def replace_image(session: AsyncSession, image_id: int, data: ImagePut) -> Image:
    """PUT: fields missing from the request are cleared."""
    image = await get_image_or_404(session, image_id)
    changes = data.model_dump()
    if image.source == ImageSource.user and not data.image_url:
        raise InvalidInputError("Pole image_url jest wymagane dla zdjęć dodanych przez użytkownika")
    _apply_changes(image, changes)
    await session.commit()
    return image


async def update_image(session: AsyncSession, image_id: int, data: ImagePatch) -> Image:
    """PATCH: fields missing from the request keep their values."""
    image = await get_image_or_404(session, image_id)
    _apply_changes(image, data.model_dump(exclude_unset=True))
    await session.commit()
    return image


async def delete_image(session: AsyncSession, image_id: int) -> None:
    """Delete an image together with its translation and links to searches and collections."""
    await get_image_or_404(session, image_id)
    # Explicit association cleanup (also enforced by ON DELETE CASCADE).
    await session.execute(delete(SearchResult).where(SearchResult.image_id == image_id))
    await session.execute(delete(CollectionItem).where(CollectionItem.image_id == image_id))
    await session.execute(delete(ImageTranslation).where(ImageTranslation.image_id == image_id))
    await session.execute(delete(Image).where(Image.id == image_id))
    await session.commit()


async def resolve_large_url(session: AsyncSession, nasa: NasaImagesClient, image: Image) -> Image:
    """Confirm the large image URL from `GET /asset/{nasa_id}` (once per NASA image)."""
    if (
        image.source != ImageSource.nasa_images
        or image.image_url_resolved
        or not image.nasa_id
        or image.media_type != "image"
    ):
        return image
    try:
        urls = await nasa.asset_urls(image.nasa_id)
    except UpstreamNotFoundError:
        urls = []  # no manifest: keep the derived URL, do not retry on every request
    except UpstreamError:
        logger.warning("Asset manifest for %s unavailable, will retry later", image.nasa_id)
        return image
    best = pick_large_url(urls)
    if best:
        image.image_url = encode_url(best)
    image.image_url_resolved = True  # bookkeeping only: updated_at intentionally unchanged
    await session.commit()
    return image
