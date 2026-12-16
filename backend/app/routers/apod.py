"""`GET /api/apod`: Astronomy Picture of the Day, cache-first by date."""

import datetime as dt
from typing import Annotated

from fastapi import APIRouter, Query

from app.deps import ApodDep, SessionDep
from app.schemas import ImageOut

router = APIRouter(tags=["apod"])


@router.get("/apod", response_model=ImageOut)
async def get_apod(
    session: SessionDep,
    apod: ApodDep,
    date: Annotated[dt.date | None, Query(description="YYYY-MM-DD, defaults to today (UTC)")] = None,
) -> ImageOut:
    image = await apod.get(session, date)
    return ImageOut.model_validate(image)
