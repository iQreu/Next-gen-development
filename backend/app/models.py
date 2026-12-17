"""ORM models (SPEC section 4).

images              all known images: from NASA search, APOD, and added by the user
search_queries      searches already sent to NASA (the search cache key and its progress)
search_results      which images belong to a search, and in what order
collections         user collections
collection_items    which images belong to a collection
image_translations  Polish machine translations of NASA descriptions
"""

import enum
import hashlib
from datetime import datetime

from sqlalchemy import JSON, Boolean, Enum, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base, UTCDateTime, utcnow


# Where an image came from. It decides what can be edited: URLs only for `user` entries.
class ImageSource(enum.StrEnum):
    nasa_images = "nasa_images"
    apod = "apod"
    user = "user"


class Image(Base):
    """One image (or APOD video) with its metadata. The file itself is not stored here, only its URL."""

    __tablename__ = "images"
    # AUTOINCREMENT: SQLite would otherwise reuse the id of a deleted newest row, while the
    # frontend remembers deleted ids and browsers cache /api/images/{id}/file for a day.
    __table_args__ = {"sqlite_autoincrement": True}

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    # NASA identifier, or `apod-YYYY-MM-DD` for APOD; NULL for user entries.
    nasa_id: Mapped[str | None] = mapped_column(String(200), unique=True, nullable=True)
    source: Mapped[ImageSource] = mapped_column(
        Enum(
            ImageSource,
            native_enum=False,
            length=20,
            values_callable=lambda members: [m.value for m in members],
            validate_strings=True,
        ),
        index=True,
    )
    title: Mapped[str] = mapped_column(String(300))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    center: Mapped[str | None] = mapped_column(String(100), nullable=True)
    photographer: Mapped[str | None] = mapped_column(String(300), nullable=True)
    date_created: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    keywords: Mapped[list[str]] = mapped_column(JSON, default=list)
    media_type: Mapped[str] = mapped_column(String(10), default="image")
    thumb_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    image_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Internal: true once the large NASA URL was confirmed via the /asset manifest.
    image_url_resolved: Mapped[bool] = mapped_column(Boolean, default=False)
    # True once the user edited a NASA/APOD entry; a later NASA refresh then keeps the edits.
    is_modified: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    # Set explicitly by the services (no `onupdate`) so internal bookkeeping such as
    # resolving the large URL does not reorder the library.
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow, index=True)

    # Upstream URLs used by /api/images/{id}/file.
    @property
    def thumb_source(self) -> str | None:
        """Original thumbnail URL; an image without a thumbnail uses its full-size URL."""
        if self.thumb_url:
            return self.thumb_url
        if self.media_type == "image":
            return self.image_url
        return None

    @property
    def full_source(self) -> str | None:
        """Original full-size image URL."""
        # For videos `image_url` holds the video URL, which is not an image: serve the thumbnail.
        if self.media_type == "image" and self.image_url:
            return self.image_url
        return self.thumb_url

    @property
    def thumb_src(self) -> str | None:
        """Thumbnail address for the frontend (our `/file` endpoint, not the original URL)."""
        return self._file_src("thumb", self.thumb_source)

    @property
    def full_src(self) -> str | None:
        """Full-size address for the frontend (our `/file` endpoint, not the original URL)."""
        return self._file_src("full", self.full_source)

    def _file_src(self, variant: str, upstream: str | None) -> str | None:
        """Build the `/file` address, or None when there is nothing to serve."""
        if not upstream:
            return None
        src = f"/api/images/{self.id}/file?variant={variant}"
        if self.source == ImageSource.user:
            # Only user entries can change their URLs, and /file responses are cached by the
            # browser for a day: a version derived from the upstream URL makes an edited URL
            # a new src (fresh request, LazyImage remount). `v` is ignored by the endpoint.
            src += f"&v={hashlib.sha256(upstream.encode('utf-8')).hexdigest()[:12]}"
        return src


class ImageTranslation(Base):
    """Machine translation of an image description, kept apart so the original stays intact."""

    __tablename__ = "image_translations"

    image_id: Mapped[int] = mapped_column(
        ForeignKey("images.id", ondelete="CASCADE"), primary_key=True
    )
    # Identifies the text (and model) it was made from; a mismatch means it is out of date.
    source_hash: Mapped[str] = mapped_column(String(64))
    description: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)


class SearchQuery(Base):
    """A search phrase already fetched from NASA. Its presence means results can come from the DB."""

    __tablename__ = "search_queries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    # Normalized phrase (see `normalize_query` in `app.services.search`).
    query: Mapped[str] = mapped_column(String(200), unique=True)
    media_type: Mapped[str] = mapped_column(String(10), default="image")
    # How many results NASA has, and how many of its pages (100 items each) we already stored.
    total_hits: Mapped[int] = mapped_column(Integer, default=0)
    nasa_pages_fetched: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    last_fetched_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)


class SearchResult(Base):
    """Links a search to an image; `position` keeps the order in which NASA returned them."""

    __tablename__ = "search_results"
    __table_args__ = (Index("ix_search_results_query_position", "query_id", "position"),)

    query_id: Mapped[int] = mapped_column(
        ForeignKey("search_queries.id", ondelete="CASCADE"), primary_key=True
    )
    image_id: Mapped[int] = mapped_column(
        ForeignKey("images.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    position: Mapped[int] = mapped_column(Integer)


class Collection(Base):
    """A named set of images created by the user."""

    __tablename__ = "collections"
    __table_args__ = {"sqlite_autoincrement": True}  # never reuse ids of deleted collections

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)


class CollectionItem(Base):
    """Links a collection to an image. The composite key prevents adding the same image twice."""

    __tablename__ = "collection_items"

    collection_id: Mapped[int] = mapped_column(
        ForeignKey("collections.id", ondelete="CASCADE"), primary_key=True
    )
    image_id: Mapped[int] = mapped_column(
        ForeignKey("images.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    added_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
