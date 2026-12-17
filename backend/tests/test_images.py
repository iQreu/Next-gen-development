"""Images CRUD (`/api/images`) and lazy resolution of the large NASA URL."""

import hashlib

import httpx
import pytest
import respx

from tests.conftest import ASSETS, mock_search, nasa_item, nasa_search_payload

USER_IMAGE = {
    "title": "  Moje zdjęcie Księżyca ",
    "image_url": "https://example.com/moon.jpg",
    "thumb_url": "https://example.com/moon-thumb.jpg",
    "description": "Zrobione teleskopem",
    "keywords": ["Moon", " teleskop ", "Moon", ""],
    "center": "Dom",
    "photographer": "Jan Kowalski",
    "date_created": "2024-05-01T20:30:00",
}


def url_version(url: str) -> str:
    return hashlib.sha256(url.encode("utf-8")).hexdigest()[:12]


async def create_user_image(client: httpx.AsyncClient, **overrides) -> dict:
    resp = await client.post("/api/images", json={**USER_IMAGE, **overrides})
    assert resp.status_code == 201, resp.text
    return resp.json()


async def seed_nasa_images(client: httpx.AsyncClient, nasa: respx.MockRouter, *ids: str) -> list[dict]:
    mock_search(nasa).mock(
        return_value=httpx.Response(200, json=nasa_search_payload([nasa_item(i) for i in ids]))
    )
    return (await client.get("/api/search", params={"q": "seed"})).json()["items"]


async def test_create_user_image(client: httpx.AsyncClient):
    body = await create_user_image(client)
    assert body["id"] > 0
    assert body["source"] == "user"
    assert body["nasa_id"] is None
    assert body["title"] == "Moje zdjęcie Księżyca"
    assert body["keywords"] == ["Moon", "teleskop"]
    assert body["date_created"] == "2024-05-01T20:30:00Z"
    assert body["media_type"] == "image"
    assert body["is_modified"] is False
    # User entries carry a version of their (editable) upstream URL, see test_editing_user_url_*.
    assert body["thumb_src"] == f"/api/images/{body['id']}/file?variant=thumb&v={url_version(USER_IMAGE['thumb_url'])}"
    assert body["full_src"] == f"/api/images/{body['id']}/file?variant=full&v={url_version(USER_IMAGE['image_url'])}"
    assert body["created_at"].endswith("Z") and body["updated_at"].endswith("Z")

    fetched = await client.get(f"/api/images/{body['id']}")
    assert fetched.status_code == 200
    assert fetched.json() == body


async def test_create_minimal_user_image(client: httpx.AsyncClient):
    resp = await client.post("/api/images", json={"title": "Minimal", "image_url": "http://example.org/a.png"})
    assert resp.status_code == 201
    body = resp.json()
    assert body["keywords"] == []
    assert body["thumb_url"] is None
    # No thumbnail: thumb variant falls back to the main image.
    assert body["thumb_src"] is not None


@pytest.mark.parametrize(
    "payload",
    [
        {"image_url": "https://example.com/a.jpg"},  # missing title
        {"title": "", "image_url": "https://example.com/a.jpg"},
        {"title": "   ", "image_url": "https://example.com/a.jpg"},
        {"title": "x" * 301, "image_url": "https://example.com/a.jpg"},
        {"title": "No url"},
        {"title": "Bad url", "image_url": "ftp://example.com/a.jpg"},
        {"title": "Bad url", "image_url": "javascript:alert(1)"},
        {"title": "Bad url", "image_url": "not a url"},
        {"title": "Bad thumb", "image_url": "https://example.com/a.jpg", "thumb_url": "file:///etc/passwd"},
        {"title": "Bad date", "image_url": "https://example.com/a.jpg", "date_created": "yesterday"},
        {"title": "Bad keywords", "image_url": "https://example.com/a.jpg", "keywords": "moon"},
        # Hosts httpx cannot request (the media proxy would fail on them).
        {"title": "Bad host", "image_url": "https://xn--.nasa.gov/a.jpg"},
        {"title": "Bad host", "image_url": "https://☃.nasa.gov/a.jpg"},
        {"title": "Bad host", "image_url": "https://example.com/a.jpg", "thumb_url": "https://xn--.example.com/t.jpg"},
    ],
)
async def test_create_validation_errors(client: httpx.AsyncClient, payload):
    resp = await client.post("/api/images", json=payload)
    assert resp.status_code == 422
    assert "detail" in resp.json()


async def test_get_missing_image_returns_404(client: httpx.AsyncClient):
    resp = await client.get("/api/images/999")
    assert resp.status_code == 404
    assert resp.json() == {"detail": "Nie znaleziono zdjęcia"}
    assert (await client.get("/api/images/abc")).status_code == 422


async def test_list_images_pagination_and_filters(client: httpx.AsyncClient, nasa: respx.MockRouter):
    await seed_nasa_images(client, nasa, "N1", "N2")
    for i in range(3):
        await create_user_image(client, title=f"Galaktyka {i}", description="spiralna")

    everything = (await client.get("/api/images", params={"page_size": 2})).json()
    assert everything["total"] == 5
    assert len(everything["items"]) == 2
    assert everything["has_more"] is True
    # updated_at desc: the most recently created user image comes first.
    assert everything["items"][0]["title"] == "Galaktyka 2"

    last = (await client.get("/api/images", params={"page_size": 2, "page": 3})).json()
    assert len(last["items"]) == 1 and last["has_more"] is False

    users = (await client.get("/api/images", params={"source": "user"})).json()
    assert users["total"] == 3
    assert {i["source"] for i in users["items"]} == {"user"}

    nasa_only = (await client.get("/api/images", params={"source": "nasa_images"})).json()
    assert nasa_only["total"] == 2

    all_sources = (await client.get("/api/images", params={"source": ""})).json()
    assert all_sources["total"] == 5

    text = (await client.get("/api/images", params={"q": "GALAKTYKA 1"})).json()
    assert [i["title"] for i in text["items"]] == ["Galaktyka 1"]

    by_description = (await client.get("/api/images", params={"q": "spiralna"})).json()
    assert by_description["total"] == 3

    wildcard = (await client.get("/api/images", params={"q": "%"})).json()
    assert wildcard["total"] == 0  # LIKE wildcards are escaped

    assert (await client.get("/api/images", params={"source": "bogus"})).status_code == 422
    assert (await client.get("/api/images", params={"page_size": 101})).status_code == 422
    assert (await client.get("/api/images", params={"page": 0})).status_code == 422


@pytest.mark.parametrize("q", ["żółw", "ŻÓŁW", "Żółw", "łąka"])
async def test_list_images_ignores_case_of_polish_letters(client: httpx.AsyncClient, q: str):
    await create_user_image(client, title="Żółw morski", description="ŁĄKA pod wodą")
    await create_user_image(client, title="Zolw", description="Laka")

    body = (await client.get("/api/images", params={"q": q})).json()

    assert [image["title"] for image in body["items"]] == ["Żółw morski"]


async def test_put_replaces_editable_fields(client: httpx.AsyncClient):
    image = await create_user_image(client)
    resp = await client.put(
        f"/api/images/{image['id']}",
        json={"title": "Nowy tytuł", "image_url": "https://example.com/new.jpg"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["title"] == "Nowy tytuł"
    assert body["image_url"] == "https://example.com/new.jpg"
    # PUT is a full update: omitted optional fields are cleared.
    assert body["description"] is None
    assert body["keywords"] == []
    assert body["thumb_url"] is None
    assert body["photographer"] is None
    assert body["is_modified"] is False  # only NASA entries get is_modified
    assert body["updated_at"] >= image["updated_at"]


async def test_put_validation(client: httpx.AsyncClient):
    image = await create_user_image(client)
    url = f"/api/images/{image['id']}"
    assert (await client.put(url, json={"image_url": "https://example.com/x.jpg"})).status_code == 422
    assert (await client.put(url, json={"title": ""})).status_code == 422
    # user entries must keep an image_url
    resp = await client.put(url, json={"title": "Bez URL"})
    assert resp.status_code == 422
    assert (await client.put("/api/images/12345", json={"title": "x"})).status_code == 404


async def test_put_on_nasa_entry_sets_is_modified_and_ignores_urls(
    client: httpx.AsyncClient, nasa: respx.MockRouter
):
    item = (await seed_nasa_images(client, nasa, "PIA1"))[0]
    resp = await client.put(
        f"/api/images/{item['id']}",
        json={
            "title": "Edytowany",
            "keywords": ["a", "b"],
            "image_url": "https://evil.example.com/x.jpg",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["title"] == "Edytowany"
    assert body["keywords"] == ["a", "b"]
    assert body["is_modified"] is True
    assert body["image_url"] == item["image_url"]  # URL fields of NASA entries are not editable
    assert body["source"] == "nasa_images"


async def test_patch_partial_update(client: httpx.AsyncClient):
    image = await create_user_image(client)
    url = f"/api/images/{image['id']}"

    resp = await client.patch(url, json={"description": "Nowy opis"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["description"] == "Nowy opis"
    assert body["title"] == image["title"]  # untouched
    assert body["keywords"] == image["keywords"]

    resp = await client.patch(url, json={"thumb_url": None, "center": ""})
    assert resp.status_code == 200
    assert resp.json()["thumb_url"] is None
    assert resp.json()["center"] is None

    assert (await client.patch(url, json={"title": None})).status_code == 422
    assert (await client.patch(url, json={"title": "   "})).status_code == 422
    assert (await client.patch(url, json={"image_url": None})).status_code == 422
    assert (await client.patch(url, json={"image_url": "ftp://x/y.jpg"})).status_code == 422
    assert (await client.patch("/api/images/999", json={"title": "x"})).status_code == 404

    empty = await client.patch(url, json={})
    assert empty.status_code == 200


async def test_editing_user_url_changes_its_src(client: httpx.AsyncClient, nasa: respx.MockRouter):
    """/file is cached by the browser for a day, so an edited URL must yield a new src."""
    image = await create_user_image(
        client,
        image_url="https://apod.nasa.gov/apod/image/a.jpg",
        thumb_url="https://apod.nasa.gov/apod/image/a_thumb.jpg",
    )
    url = f"/api/images/{image['id']}"

    retitled = (await client.patch(url, json={"title": "Inny tytuł"})).json()
    assert retitled["thumb_src"] == image["thumb_src"]  # unrelated edits keep the src
    assert retitled["full_src"] == image["full_src"]

    edited = (await client.patch(url, json={"image_url": "https://apod.nasa.gov/apod/image/b.jpg"})).json()
    assert edited["full_src"] != image["full_src"]
    assert edited["full_src"].startswith(f"/api/images/{image['id']}/file?variant=full&v=")
    assert edited["thumb_src"] == image["thumb_src"]  # the thumbnail URL did not change

    # The version is ignored by the endpoint, which serves the new upstream URL.
    upstream = nasa.route(method="GET", host="apod.nasa.gov").mock(
        return_value=httpx.Response(200, content=b"B", headers={"content-type": "image/jpeg"})
    )
    resp = await client.get(edited["full_src"])
    assert resp.status_code == 200
    assert resp.content == b"B"
    assert str(upstream.calls.last.request.url) == "https://apod.nasa.gov/apod/image/b.jpg"

    # Collections reuse thumb_src as cover_src, so covers follow thumbnail edits too.
    collection = (await client.post("/api/collections", json={"name": "K"})).json()
    await client.post(f"/api/collections/{collection['id']}/items", json={"image_id": image["id"]})
    rethumbed = (await client.patch(url, json={"thumb_url": "https://apod.nasa.gov/apod/image/c.jpg"})).json()
    assert rethumbed["thumb_src"] != image["thumb_src"]
    cover = (await client.get(f"/api/collections/{collection['id']}")).json()["cover_src"]
    assert cover == rethumbed["thumb_src"]


async def test_nasa_entries_keep_plain_src(client: httpx.AsyncClient, nasa: respx.MockRouter):
    item = (await seed_nasa_images(client, nasa, "PLAIN1"))[0]
    assert item["thumb_src"] == f"/api/images/{item['id']}/file?variant=thumb"
    assert item["full_src"] == f"/api/images/{item['id']}/file?variant=full"


async def test_delete_image(client: httpx.AsyncClient):
    image = await create_user_image(client)
    resp = await client.delete(f"/api/images/{image['id']}")
    assert resp.status_code == 204
    assert resp.content == b""
    assert (await client.get(f"/api/images/{image['id']}")).status_code == 404
    assert (await client.delete(f"/api/images/{image['id']}")).status_code == 404


async def test_deleted_image_id_is_never_reused(client: httpx.AsyncClient):
    # The frontend remembers deleted ids for the session and the browser caches
    # /api/images/{id}/file for a day, so a new row must never inherit a deleted id.
    first = await create_user_image(client)
    newest = await create_user_image(client)
    assert (await client.delete(f"/api/images/{newest['id']}")).status_code == 204
    again = await create_user_image(client)
    assert again["id"] > newest["id"] > first["id"]


async def test_delete_removes_search_associations(client: httpx.AsyncClient, nasa: respx.MockRouter):
    items = await seed_nasa_images(client, nasa, "D1", "D2", "D3")
    assert (await client.delete(f"/api/images/{items[1]['id']}")).status_code == 204

    cached = (await client.get("/api/search", params={"q": "seed"})).json()
    assert cached["source"] == "database"
    assert [i["nasa_id"] for i in cached["items"]] == ["D1", "D3"]
    assert cached["total"] == 2


async def test_get_nasa_image_resolves_large_url_lazily(client: httpx.AsyncClient, nasa: respx.MockRouter):
    item = (await seed_nasa_images(client, nasa, "PIA 77"))[0]
    assert item["image_url"].endswith("PIA%2077~medium.jpg")

    manifest = nasa.route(method="GET", host="images-api.nasa.gov", path__regex=r"^/asset/.+").mock(
        return_value=httpx.Response(
            200,
            json={
                "collection": {
                    "items": [
                        {"href": "http://images-assets.nasa.gov/image/PIA 77/PIA 77~orig.tif"},
                        {"href": "http://images-assets.nasa.gov/image/PIA 77/PIA 77~orig.jpg"},
                        {"href": "http://images-assets.nasa.gov/image/PIA 77/PIA 77~large.jpg"},
                        {"href": "http://images-assets.nasa.gov/image/PIA 77/PIA 77~medium.jpg"},
                        {"href": "http://images-assets.nasa.gov/image/PIA 77/PIA 77~thumb.jpg"},
                        {"href": "http://images-assets.nasa.gov/image/PIA 77/metadata.json"},
                    ]
                }
            },
        )
    )

    detail = (await client.get(f"/api/images/{item['id']}")).json()
    assert detail["image_url"] == "https://images-assets.nasa.gov/image/PIA%2077/PIA%2077~large.jpg"
    assert manifest.call_count == 1
    assert manifest.calls.last.request.url.raw_path == b"/asset/PIA%2077"
    assert detail["updated_at"] == item["updated_at"]  # bookkeeping does not reorder the library

    again = (await client.get(f"/api/images/{item['id']}")).json()
    assert again["image_url"] == detail["image_url"]
    assert manifest.call_count == 1  # resolved once, stored in the database


async def test_large_url_resolution_failure_keeps_derived_url(
    client: httpx.AsyncClient, nasa: respx.MockRouter
):
    item = (await seed_nasa_images(client, nasa, "PIA88"))[0]
    manifest = nasa.route(method="GET", host="images-api.nasa.gov", path="/asset/PIA88")
    manifest.mock(side_effect=httpx.ConnectError("down"))

    detail = await client.get(f"/api/images/{item['id']}")
    assert detail.status_code == 200
    assert detail.json()["image_url"] == f"{ASSETS}/PIA88/PIA88~medium.jpg"

    # Retried on the next request once NASA is back; prefers ~medium when there is no ~large.
    manifest.mock(
        return_value=httpx.Response(
            200,
            json={"collection": {"items": [{"href": f"{ASSETS}/PIA88/PIA88~medium.png"}, {"href": f"{ASSETS}/PIA88/PIA88~orig.jpg"}]}},
        )
    )
    detail = (await client.get(f"/api/images/{item['id']}")).json()
    assert detail["image_url"] == f"{ASSETS}/PIA88/PIA88~medium.png"
    assert manifest.call_count == 2


async def test_user_image_never_calls_asset_manifest(client: httpx.AsyncClient, nasa: respx.MockRouter):
    image = await create_user_image(client)
    resp = await client.get(f"/api/images/{image['id']}")
    assert resp.status_code == 200
    assert len(nasa.calls) == 0


async def test_null_keywords_mean_empty_list(client: httpx.AsyncClient):
    created = await client.post(
        "/api/images", json={"title": "K", "image_url": "https://example.com/k.jpg", "keywords": None}
    )
    assert created.status_code == 201
    assert created.json()["keywords"] == []
    image_id = created.json()["id"]
    patched = await client.patch(f"/api/images/{image_id}", json={"keywords": ["a"]})
    assert patched.json()["keywords"] == ["a"]
    cleared = await client.patch(f"/api/images/{image_id}", json={"keywords": None})
    assert cleared.status_code == 200
    assert cleared.json()["keywords"] == []
