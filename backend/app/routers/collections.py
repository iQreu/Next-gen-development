"""Collections CRUD and item membership.

GET    /api/collections                        list with image counts and covers
POST   /api/collections                        create
GET    /api/collections/{id}                   one collection with its images
PUT    /api/collections/{id}                   change name / description
DELETE /api/collections/{id}                   delete (the images stay)
POST   /api/collections/{id}/items             add an image
DELETE /api/collections/{id}/items/{image_id}  remove an image from the collection

The logic is in `app.services.collections`.
"""

from fastapi import APIRouter, Response, status

from app.deps import SessionDep
from app.schemas import (
    CollectionCreate,
    CollectionDetail,
    CollectionItemCreate,
    CollectionOut,
    CollectionUpdate,
)
from app.services import collections as collection_service

router = APIRouter(prefix="/collections", tags=["collections"])


@router.get("", response_model=list[CollectionOut])
async def list_collections(session: SessionDep) -> list[CollectionOut]:
    return await collection_service.list_collections(session)


@router.post("", response_model=CollectionOut, status_code=status.HTTP_201_CREATED)
async def create_collection(session: SessionDep, body: CollectionCreate) -> CollectionOut:
    collection = await collection_service.create_collection(session, body)
    return await collection_service.collection_out(session, collection)


@router.get("/{collection_id}", response_model=CollectionDetail)
async def get_collection(session: SessionDep, collection_id: int) -> CollectionDetail:
    collection = await collection_service.get_collection_or_404(session, collection_id)
    return await collection_service.collection_detail(session, collection)


@router.put("/{collection_id}", response_model=CollectionOut)
async def update_collection(
    session: SessionDep, collection_id: int, body: CollectionUpdate
) -> CollectionOut:
    collection = await collection_service.update_collection(session, collection_id, body)
    return await collection_service.collection_out(session, collection)


@router.delete("/{collection_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_collection(session: SessionDep, collection_id: int) -> Response:
    await collection_service.delete_collection(session, collection_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{collection_id}/items",
    response_model=CollectionDetail,
    status_code=status.HTTP_201_CREATED,
)
async def add_collection_item(
    session: SessionDep, collection_id: int, body: CollectionItemCreate
) -> CollectionDetail:
    collection = await collection_service.add_item(session, collection_id, body.image_id)
    return await collection_service.collection_detail(session, collection)


@router.delete("/{collection_id}/items/{image_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_collection_item(session: SessionDep, collection_id: int, image_id: int) -> Response:
    await collection_service.remove_item(session, collection_id, image_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
