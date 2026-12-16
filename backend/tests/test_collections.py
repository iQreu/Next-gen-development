"""Collections CRUD, membership and cascades."""

import httpx
import pytest


async def make_image(client: httpx.AsyncClient, title: str) -> dict:
    resp = await client.post(
        "/api/images",
        json={"title": title, "image_url": f"https://example.com/{title}.jpg"},
    )
    assert resp.status_code == 201
    return resp.json()


async def make_collection(client: httpx.AsyncClient, name: str = "Ulubione", **extra) -> dict:
    resp = await client.post("/api/collections", json={"name": name, **extra})
    assert resp.status_code == 201, resp.text
    return resp.json()


async def test_deleted_collection_id_is_never_reused(client: httpx.AsyncClient):
    newest = await make_collection(client, "Pierwsza")
    assert (await client.delete(f"/api/collections/{newest['id']}")).status_code == 204
    again = await make_collection(client, "Druga")
    assert again["id"] > newest["id"]


async def test_collection_crud(client: httpx.AsyncClient):
    created = await make_collection(client, "  Mgławice ", description="Najładniejsze")
    assert created["name"] == "Mgławice"
    assert created["description"] == "Najładniejsze"
    assert created["image_count"] == 0
    assert created["cover_src"] is None
    assert created["created_at"].endswith("Z")

    listing = (await client.get("/api/collections")).json()
    assert [c["id"] for c in listing] == [created["id"]]

    detail = (await client.get(f"/api/collections/{created['id']}")).json()
    assert detail["images"] == []
    assert detail["name"] == "Mgławice"

    updated = await client.put(f"/api/collections/{created['id']}", json={"name": "Galaktyki"})
    assert updated.status_code == 200
    assert updated.json()["name"] == "Galaktyki"
    assert updated.json()["description"] is None  # PUT replaces

    assert (await client.delete(f"/api/collections/{created['id']}")).status_code == 204
    assert (await client.get(f"/api/collections/{created['id']}")).status_code == 404
    assert (await client.get("/api/collections")).json() == []


@pytest.mark.parametrize(
    "payload",
    [{}, {"name": ""}, {"name": "   "}, {"name": "x" * 121}, {"name": None}, {"description": "bez nazwy"}],
)
async def test_collection_validation(client: httpx.AsyncClient, payload):
    assert (await client.post("/api/collections", json=payload)).status_code == 422
    collection = await make_collection(client)
    assert (await client.put(f"/api/collections/{collection['id']}", json=payload)).status_code == 422


async def test_collection_404s(client: httpx.AsyncClient):
    image = await make_image(client, "a")
    assert (await client.get("/api/collections/42")).status_code == 404
    assert (await client.put("/api/collections/42", json={"name": "x"})).status_code == 404
    assert (await client.delete("/api/collections/42")).status_code == 404
    assert (await client.post("/api/collections/42/items", json={"image_id": image["id"]})).status_code == 404
    assert (await client.delete(f"/api/collections/42/items/{image['id']}")).status_code == 404

    collection = await make_collection(client)
    resp = await client.post(f"/api/collections/{collection['id']}/items", json={"image_id": 999})
    assert resp.status_code == 404
    assert resp.json() == {"detail": "Nie znaleziono zdjęcia"}
    assert (await client.post(f"/api/collections/{collection['id']}/items", json={})).status_code == 422
    assert (
        await client.post(f"/api/collections/{collection['id']}/items", json={"image_id": "abc"})
    ).status_code == 422
    # removing an image that is not in the collection
    assert (await client.delete(f"/api/collections/{collection['id']}/items/{image['id']}")).status_code == 404


async def test_items_add_idempotent_and_remove(client: httpx.AsyncClient):
    first = await make_image(client, "first")
    second = await make_image(client, "second")
    collection = await make_collection(client)
    cid = collection["id"]

    resp = await client.post(f"/api/collections/{cid}/items", json={"image_id": first["id"]})
    assert resp.status_code == 201
    detail = resp.json()
    assert detail["image_count"] == 1
    assert [i["id"] for i in detail["images"]] == [first["id"]]
    assert detail["cover_src"] == first["thumb_src"]

    await client.post(f"/api/collections/{cid}/items", json={"image_id": second["id"]})
    again = await client.post(f"/api/collections/{cid}/items", json={"image_id": first["id"]})
    assert again.status_code == 201  # duplicate is not an error
    assert again.json()["image_count"] == 2
    assert [i["id"] for i in again.json()["images"]] == [first["id"], second["id"]]

    listing = (await client.get("/api/collections")).json()
    assert listing[0]["image_count"] == 2
    assert listing[0]["cover_src"] == first["thumb_src"]

    assert (await client.delete(f"/api/collections/{cid}/items/{first['id']}")).status_code == 204
    detail = (await client.get(f"/api/collections/{cid}")).json()
    assert [i["id"] for i in detail["images"]] == [second["id"]]
    assert detail["cover_src"] == second["thumb_src"]
    # the image itself still exists
    assert (await client.get(f"/api/images/{first['id']}")).status_code == 200


async def test_cascade_deletes(client: httpx.AsyncClient):
    keep = await make_image(client, "keep")
    doomed = await make_image(client, "doomed")
    a = await make_collection(client, "A")
    b = await make_collection(client, "B")
    for collection in (a, b):
        for image in (keep, doomed):
            await client.post(f"/api/collections/{collection['id']}/items", json={"image_id": image["id"]})

    # Deleting an image removes it from every collection.
    assert (await client.delete(f"/api/images/{doomed['id']}")).status_code == 204
    for collection in (a, b):
        detail = (await client.get(f"/api/collections/{collection['id']}")).json()
        assert [i["id"] for i in detail["images"]] == [keep["id"]]
        assert detail["image_count"] == 1

    # Deleting a collection keeps its images and the other collection's membership.
    assert (await client.delete(f"/api/collections/{a['id']}")).status_code == 204
    assert (await client.get(f"/api/images/{keep['id']}")).status_code == 200
    detail_b = (await client.get(f"/api/collections/{b['id']}")).json()
    assert [i["id"] for i in detail_b["images"]] == [keep["id"]]

    # Re-adding to a fresh collection works (no stale association rows left behind).
    c = await make_collection(client, "C")
    resp = await client.post(f"/api/collections/{c['id']}/items", json={"image_id": keep["id"]})
    assert resp.json()["image_count"] == 1


async def test_database_level_cascade(app, client: httpx.AsyncClient):
    """ON DELETE CASCADE is enforced by SQLite itself (PRAGMA foreign_keys=ON)."""
    from sqlalchemy import text

    image = await make_image(client, "raw")
    collection = await make_collection(client, "Raw")
    await client.post(f"/api/collections/{collection['id']}/items", json={"image_id": image["id"]})

    async with app.state.sessionmaker() as session:
        await session.execute(text("DELETE FROM images WHERE id = :id"), {"id": image["id"]})
        await session.commit()
        remaining = await session.scalar(text("SELECT COUNT(*) FROM collection_items"))
    assert remaining == 0

    other = await make_image(client, "other")
    await client.post(f"/api/collections/{collection['id']}/items", json={"image_id": other["id"]})
    async with app.state.sessionmaker() as session:
        await session.execute(text("DELETE FROM collections WHERE id = :id"), {"id": collection["id"]})
        await session.commit()
        remaining = await session.scalar(text("SELECT COUNT(*) FROM collection_items"))
    assert remaining == 0
    assert (await client.get(f"/api/images/{other['id']}")).status_code == 200
