"""Pydantic v2 request/response schemas (SPEC section 6)."""

from datetime import UTC, datetime
from typing import Annotated, Generic, Literal, TypeVar
from urllib.parse import urlsplit

import httpx
from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StringConstraints,
    model_validator,
)

from app.models import ImageSource

T = TypeVar("T")


# --- reusable field types -------------------------------------------------------------


def _blank_to_none(value: object) -> object:
    if isinstance(value, str) and not value.strip():
        return None
    return value


def _validate_http_url(value: str) -> str:
    value = value.strip()
    parts = urlsplit(value)
    if parts.scheme.lower() not in ("http", "https") or not parts.hostname:
        raise ValueError("URL musi zaczynać się od http:// lub https:// i zawierać host")
    try:
        # The media proxy fetches these URLs with httpx; reject what it cannot request
        # (e.g. invalid IDNA hosts such as "xn--.example.com").
        httpx.Request("GET", value)
    except (httpx.InvalidURL, ValueError):
        raise ValueError("Nieprawidłowy adres URL (host lub znaki)") from None
    return value


def _none_to_list(value: object) -> object:
    return [] if value is None else value


def _clean_keywords(value: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for keyword in value:
        if keyword and keyword not in seen:
            seen.add(keyword)
            result.append(keyword)
    return result


def _assume_utc(value: datetime | None) -> datetime | None:
    if value is not None and value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value


Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]
HttpUrlStr = Annotated[
    str, StringConstraints(max_length=2000), AfterValidator(_validate_http_url)
]
OptionalHttpUrl = Annotated[HttpUrlStr | None, BeforeValidator(_blank_to_none)]
OptionalDescription = Annotated[
    Annotated[str, StringConstraints(strip_whitespace=True, max_length=50_000)] | None,
    BeforeValidator(_blank_to_none),
]
OptionalCenter = Annotated[
    Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)] | None,
    BeforeValidator(_blank_to_none),
]
OptionalPhotographer = Annotated[
    Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)] | None,
    BeforeValidator(_blank_to_none),
]
Keyword = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]
Keywords = Annotated[
    list[Keyword],
    Field(max_length=100),
    BeforeValidator(_none_to_list),
    AfterValidator(_clean_keywords),
]
OptionalDateTime = Annotated[
    datetime | None, BeforeValidator(_blank_to_none), AfterValidator(_assume_utc)
]

CollectionName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
CollectionDescription = Annotated[
    Annotated[str, StringConstraints(strip_whitespace=True, max_length=5_000)] | None,
    BeforeValidator(_blank_to_none),
]


# --- generic page ---------------------------------------------------------------------


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    page_size: int
    has_more: bool


# --- images ---------------------------------------------------------------------------


class ImageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nasa_id: str | None
    source: ImageSource
    title: str
    description: str | None
    center: str | None
    photographer: str | None
    date_created: datetime | None
    keywords: list[str]
    media_type: str
    thumb_url: str | None
    image_url: str | None
    thumb_src: str | None
    full_src: str | None
    is_modified: bool
    created_at: datetime
    updated_at: datetime


class ImageCreate(BaseModel):
    title: Title
    image_url: HttpUrlStr
    thumb_url: OptionalHttpUrl = None
    description: OptionalDescription = None
    keywords: Keywords = Field(default_factory=list)
    center: OptionalCenter = None
    photographer: OptionalPhotographer = None
    date_created: OptionalDateTime = None


class ImagePut(BaseModel):
    """Full update of the editable fields. Omitted optional fields are cleared.

    `image_url` / `thumb_url` are only applied to user-created entries (ignored for NASA ones).
    """

    title: Title
    description: OptionalDescription = None
    keywords: Keywords = Field(default_factory=list)
    center: OptionalCenter = None
    photographer: OptionalPhotographer = None
    date_created: OptionalDateTime = None
    image_url: OptionalHttpUrl = None
    thumb_url: OptionalHttpUrl = None


class ImagePatch(BaseModel):
    """Partial update; only fields present in the body are changed."""

    title: Title | None = None
    description: OptionalDescription = None
    keywords: Keywords | None = None
    center: OptionalCenter = None
    photographer: OptionalPhotographer = None
    date_created: OptionalDateTime = None
    image_url: OptionalHttpUrl = None
    thumb_url: OptionalHttpUrl = None

    @model_validator(mode="after")
    def _title_not_null(self) -> "ImagePatch":
        if "title" in self.model_fields_set and self.title is None:
            raise ValueError("Pole title nie może być puste")
        return self


# --- search ---------------------------------------------------------------------------

SearchSource = Literal["nasa", "database", "database+nasa", "database-fallback"]


class SearchResponse(Page[ImageOut]):
    query: str
    source: SearchSource


# --- collections ----------------------------------------------------------------------


class CollectionCreate(BaseModel):
    name: CollectionName
    description: CollectionDescription = None


class CollectionUpdate(BaseModel):
    name: CollectionName
    description: CollectionDescription = None


class CollectionOut(BaseModel):
    id: int
    name: str
    description: str | None
    image_count: int
    cover_src: str | None
    created_at: datetime
    updated_at: datetime


class CollectionDetail(CollectionOut):
    images: list[ImageOut]


class CollectionItemCreate(BaseModel):
    image_id: int


class HealthOut(BaseModel):
    status: Literal["ok"] = "ok"
