"""FastAPI dependencies giving access to the objects created in the app lifespan.

The NASA client and the services are created once in `app.main` and stored in `app.state`;
the functions below hand them over to the endpoints.
"""

from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.services.apod import ApodService
from app.services.media import MediaService
from app.services.nasa_images import NasaImagesClient
from app.services.translation import TranslationService


def get_nasa(request: Request) -> NasaImagesClient:
    return request.app.state.nasa


def get_apod_service(request: Request) -> ApodService:
    return request.app.state.apod


def get_media_service(request: Request) -> MediaService:
    return request.app.state.media


def get_translation_service(request: Request) -> TranslationService:
    return request.app.state.translation


# Parameter types for endpoints: `session: SessionDep` is enough to have the object injected.
# The session is new for every request, the other objects are shared.
SessionDep = Annotated[AsyncSession, Depends(get_session)]
NasaDep = Annotated[NasaImagesClient, Depends(get_nasa)]
ApodDep = Annotated[ApodService, Depends(get_apod_service)]
MediaDep = Annotated[MediaService, Depends(get_media_service)]
TranslationDep = Annotated[TranslationService, Depends(get_translation_service)]
