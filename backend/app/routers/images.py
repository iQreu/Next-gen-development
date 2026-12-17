"""Images CRUD + `GET /api/images/{id}/file` streaming proxy.

GET    /api/images                   paged list, optionally filtered by `source` and text `q`
POST   /api/images                   add a user image
GET    /api/images/{id}              details (looks up the large NASA URL on first use)
PUT    /api/images/{id}              replace all editable fields
PATCH  /api/images/{id}              change only the fields sent
DELETE /api/images/{id}              delete
GET    /api/images/{id}/translation  Polish description (translated on first use)
GET    /api/images/{id}/file         image bytes, `variant=thumb` or `variant=full`

The logic is in `app.services.images`, in `app.services.media` for the file, and in
`app.services.translation` for the translation.
"""

from typing import Annotated, Literal

from fastapi import APIRouter, Query, Response, status

from app.deps import MediaDep, NasaDep, SessionDep, TranslationDep
from app.models import ImageSource
from app.schemas import ImageCreate, ImageOut, ImagePatch, ImagePut, ImageTranslationOut, Page
from app.services import images as image_service
from app.services.errors import InvalidInputError

router = APIRouter(prefix="/images", tags=["images"])


def _parse_source(source: str | None) -> ImageSource | None:
    """Turn the `source` query parameter into an enum value; None means no filter."""
    if source is None or not source.strip():
        return None  # `?source=` means "all"
    try:
        return ImageSource(source.strip())
    except ValueError:
        allowed = ", ".join(s.value for s in ImageSource)
        raise InvalidInputError(f"Nieprawidłowe źródło '{source}'. Dozwolone: {allowed}") from None


@router.get("", response_model=Page[ImageOut])
async def list_images(
    session: SessionDep,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 24,
    source: Annotated[str | None, Query(description="nasa_images | apod | user")] = None,
    q: Annotated[str | None, Query(max_length=200)] = None,
) -> Page[ImageOut]:
    images, total = await image_service.list_images(
        session, page, page_size, _parse_source(source), (q or "").strip() or None
    )
    return Page[ImageOut](
        items=[ImageOut.model_validate(image) for image in images],
        total=total,
        page=page,
        page_size=page_size,
        has_more=(page - 1) * page_size + len(images) < total,
    )


@router.post("", response_model=ImageOut, status_code=status.HTTP_201_CREATED)
async def create_image(session: SessionDep, body: ImageCreate) -> ImageOut:
    image = await image_service.create_image(session, body)
    return ImageOut.model_validate(image)


@router.get("/{image_id}", response_model=ImageOut)
async def get_image(session: SessionDep, nasa: NasaDep, image_id: int) -> ImageOut:
    image = await image_service.get_image_or_404(session, image_id)
    image = await image_service.resolve_large_url(session, nasa, image)
    return ImageOut.model_validate(image)


@router.put("/{image_id}", response_model=ImageOut)
async def replace_image(session: SessionDep, image_id: int, body: ImagePut) -> ImageOut:
    image = await image_service.replace_image(session, image_id, body)
    return ImageOut.model_validate(image)


@router.patch("/{image_id}", response_model=ImageOut)
async def update_image(session: SessionDep, image_id: int, body: ImagePatch) -> ImageOut:
    image = await image_service.update_image(session, image_id, body)
    return ImageOut.model_validate(image)


@router.delete("/{image_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_image(session: SessionDep, image_id: int) -> Response:
    await image_service.delete_image(session, image_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{image_id}/translation", response_model=ImageTranslationOut)
async def get_image_translation(translation: TranslationDep, image_id: int) -> ImageTranslationOut:
    return ImageTranslationOut(description=await translation.translate_image(image_id))


@router.get(
    "/{image_id}/file",
    response_class=Response,
    responses={
        200: {"content": {"image/jpeg": {}}, "description": "Image bytes (streamed)"},
        307: {"description": "Redirect to a non-allowlisted original URL"},
    },
)
async def image_file(
    session: SessionDep,
    nasa: NasaDep,
    media: MediaDep,
    image_id: int,
    variant: Literal["thumb", "full"] = "thumb",
) -> Response:
    image = await image_service.get_image_or_404(session, image_id)
    if variant == "full":
        image = await image_service.resolve_large_url(session, nasa, image)
        url = image.full_source
    else:
        url = image.thumb_source
    await session.close()  # release the DB connection before a potentially long transfer
    return await media.respond(url)
