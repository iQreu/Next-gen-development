"""Collections CRUD and membership.

`list_collections`, `collection_out` and `collection_detail` build API responses; the other
public functions read or change the data. The cover of a collection is its oldest added image.
"""

from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import utcnow
from app.models import Collection, CollectionItem, Image
from app.schemas import CollectionCreate, CollectionDetail, CollectionOut, CollectionUpdate, ImageOut
from app.services.errors import NotFoundError
from app.services.images import IMAGE_NOT_FOUND

COLLECTION_NOT_FOUND = "Nie znaleziono kolekcji"


async def get_collection_or_404(session: AsyncSession, collection_id: int) -> Collection:
    collection = await session.get(Collection, collection_id)
    if collection is None:
        raise NotFoundError(COLLECTION_NOT_FOUND)
    return collection


def _to_out(collection: Collection, image_count: int, cover: Image | None) -> CollectionOut:
    """Combine a collection row with its image count and cover into the API schema."""
    return CollectionOut(
        id=collection.id,
        name=collection.name,
        description=collection.description,
        image_count=image_count,
        cover_src=cover.thumb_src if cover is not None else None,
        created_at=collection.created_at,
        updated_at=collection.updated_at,
    )


async def _summaries(
    session: AsyncSession, collection_ids: list[int]
) -> dict[int, tuple[int, Image | None]]:
    """image_count and first image (by `added_at`) per collection, in one query."""
    if not collection_ids:
        return {}
    ranked = (
        select(
            CollectionItem.collection_id.label("collection_id"),
            CollectionItem.image_id.label("image_id"),
            func.row_number()
            .over(
                partition_by=CollectionItem.collection_id,
                order_by=(CollectionItem.added_at, CollectionItem.image_id),
            )
            .label("rn"),
            func.count().over(partition_by=CollectionItem.collection_id).label("cnt"),
        )
        .where(CollectionItem.collection_id.in_(collection_ids))
        .subquery()
    )
    rows = await session.execute(
        select(ranked.c.collection_id, ranked.c.cnt, Image)
        .join(Image, Image.id == ranked.c.image_id)
        .where(ranked.c.rn == 1)
    )
    return {row.collection_id: (int(row.cnt), row.Image) for row in rows}


async def list_collections(session: AsyncSession) -> list[CollectionOut]:
    """All collections, newest first."""
    collections = list(
        (
            await session.scalars(
                select(Collection).order_by(Collection.created_at.desc(), Collection.id.desc())
            )
        ).all()
    )
    summaries = await _summaries(session, [c.id for c in collections])
    return [_to_out(c, *summaries.get(c.id, (0, None))) for c in collections]


async def collection_out(session: AsyncSession, collection: Collection) -> CollectionOut:
    """API schema of one collection, without its images."""
    count, cover = (await _summaries(session, [collection.id])).get(collection.id, (0, None))
    return _to_out(collection, count, cover)


async def collection_detail(session: AsyncSession, collection: Collection) -> CollectionDetail:
    """API schema of one collection with its images, in the order they were added."""
    images = list(
        (
            await session.scalars(
                select(Image)
                .join(CollectionItem, CollectionItem.image_id == Image.id)
                .where(CollectionItem.collection_id == collection.id)
                .order_by(CollectionItem.added_at, CollectionItem.image_id)
            )
        ).all()
    )
    base = _to_out(collection, len(images), images[0] if images else None)
    return CollectionDetail(
        **base.model_dump(), images=[ImageOut.model_validate(image) for image in images]
    )


async def create_collection(session: AsyncSession, data: CollectionCreate) -> Collection:
    now = utcnow()
    collection = Collection(
        name=data.name, description=data.description, created_at=now, updated_at=now
    )
    session.add(collection)
    await session.commit()
    return collection


async def update_collection(
    session: AsyncSession, collection_id: int, data: CollectionUpdate
) -> Collection:
    """Replace the name and description."""
    collection = await get_collection_or_404(session, collection_id)
    collection.name = data.name
    collection.description = data.description
    collection.updated_at = utcnow()
    await session.commit()
    return collection


async def delete_collection(session: AsyncSession, collection_id: int) -> None:
    await get_collection_or_404(session, collection_id)
    # Images stay; only memberships go (also enforced by ON DELETE CASCADE).
    await session.execute(delete(CollectionItem).where(CollectionItem.collection_id == collection_id))
    await session.execute(delete(Collection).where(Collection.id == collection_id))
    await session.commit()


async def add_item(session: AsyncSession, collection_id: int, image_id: int) -> Collection:
    """Add an existing image to a collection."""
    collection = await get_collection_or_404(session, collection_id)
    if await session.get(Image, image_id) is None:
        raise NotFoundError(IMAGE_NOT_FOUND)
    existing = await session.get(CollectionItem, (collection_id, image_id))
    if existing is None:  # idempotent: adding twice is not an error
        now = utcnow()
        session.add(CollectionItem(collection_id=collection_id, image_id=image_id, added_at=now))
        collection.updated_at = now
        try:
            await session.commit()
        except IntegrityError:
            await session.rollback()  # concurrent duplicate add
            collection = await get_collection_or_404(session, collection_id)
    return collection


async def remove_item(session: AsyncSession, collection_id: int, image_id: int) -> None:
    """Take an image out of a collection; the image itself stays in the library."""
    collection = await get_collection_or_404(session, collection_id)
    result = await session.execute(
        delete(CollectionItem).where(
            CollectionItem.collection_id == collection_id, CollectionItem.image_id == image_id
        )
    )
    if not result.rowcount:
        raise NotFoundError("Tego zdjęcia nie ma w kolekcji")
    collection.updated_at = utcnow()
    await session.commit()
