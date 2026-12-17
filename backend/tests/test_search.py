"""Cache-first search (SPEC section 5)."""

import httpx
import pytest
import respx

from tests.conftest import mock_search, nasa_item, nasa_pages, nasa_search_payload


async def test_first_search_hits_nasa_and_stores(client: httpx.AsyncClient, nasa: respx.MockRouter):
    route = mock_search(nasa).mock(side_effect=nasa_pages("PIA", total_hits=150))

    resp = await client.get("/api/search", params={"q": "  Moon  "})

    assert resp.status_code == 200
    body = resp.json()
    assert body["source"] == "nasa"
    assert body["query"] == "moon"
    assert body["page"] == 1 and body["page_size"] == 24
    assert len(body["items"]) == 24
    assert body["total"] == 150
    assert body["has_more"] is True
    first = body["items"][0]
    assert first["nasa_id"] == "PIA0000"
    assert first["source"] == "nasa_images"
    assert first["thumb_url"].endswith("PIA0000~thumb.jpg")
    assert first["image_url"].endswith("PIA0000~medium.jpg")
    assert first["thumb_src"] == f"/api/images/{first['id']}/file?variant=thumb"
    assert first["full_src"] == f"/api/images/{first['id']}/file?variant=full"
    assert first["date_created"] == "2015-07-14T00:00:00Z"
    assert first["is_modified"] is False

    assert route.call_count == 1
    sent = route.calls.last.request
    assert sent.url.params["q"] == "moon"
    assert sent.url.params["media_type"] == "image"
    assert sent.url.params["page"] == "1"

    # The whole first NASA page (100 items) is stored in the database.
    library = (await client.get("/api/images", params={"page_size": 1})).json()
    assert library["total"] == 100


async def test_second_search_is_served_from_database(client: httpx.AsyncClient, nasa: respx.MockRouter):
    route = mock_search(nasa).mock(side_effect=nasa_pages("PIA", total_hits=60))

    first = await client.get("/api/search", params={"q": "Moon   Landing"})
    assert first.json()["source"] == "nasa"

    second = await client.get("/api/search", params={"q": "  moon landing "})
    assert second.status_code == 200
    body = second.json()
    assert body["source"] == "database"
    assert body["query"] == "moon landing"
    assert [i["nasa_id"] for i in body["items"]] == [i["nasa_id"] for i in first.json()["items"]]
    assert route.call_count == 1  # no NASA call for the cached query

    # Paging inside already fetched results also never calls NASA.
    page3 = (await client.get("/api/search", params={"q": "MOON LANDING", "page": 3})).json()
    assert page3["source"] == "database"
    assert len(page3["items"]) == 12
    assert page3["has_more"] is False
    assert page3["total"] == 60
    assert route.call_count == 1


async def test_paging_past_cached_results_fetches_next_nasa_page(
    client: httpx.AsyncClient, nasa: respx.MockRouter
):
    route = mock_search(nasa).mock(side_effect=nasa_pages("N", total_hits=250))

    assert (await client.get("/api/search", params={"q": "mars"})).json()["source"] == "nasa"
    assert route.call_count == 1

    # page 5 x 24 needs results 96..119, but only 100 are cached -> NASA page 2.
    resp = await client.get("/api/search", params={"q": "mars", "page": 5})
    body = resp.json()
    assert body["source"] == "database+nasa"
    assert [i["nasa_id"] for i in body["items"]] == [f"N{i:04d}" for i in range(96, 120)]
    assert body["has_more"] is True
    assert body["total"] == 250
    assert route.call_count == 2
    assert route.calls.last.request.url.params["page"] == "2"

    # Now cached: no further call.
    again = (await client.get("/api/search", params={"q": "mars", "page": 5})).json()
    assert again["source"] == "database"
    assert route.call_count == 2

    # Last page: NASA page 3 has only 50 items.
    last = (await client.get("/api/search", params={"q": "mars", "page": 3, "page_size": 100})).json()
    assert last["source"] == "database+nasa"
    assert len(last["items"]) == 50
    assert last["has_more"] is False
    assert route.call_count == 3

    beyond = (await client.get("/api/search", params={"q": "mars", "page": 4, "page_size": 100})).json()
    assert beyond["items"] == []
    assert beyond["has_more"] is False
    assert route.call_count == 3


async def test_nasa_page_limit_is_ten_pages(client: httpx.AsyncClient, nasa: respx.MockRouter):
    route = mock_search(nasa).mock(side_effect=nasa_pages("X", total_hits=5000))

    body = (await client.get("/api/search", params={"q": "earth", "page": 10, "page_size": 100})).json()
    assert len(body["items"]) == 100
    assert body["has_more"] is False
    assert body["total"] == 1000
    assert route.call_count == 10

    more = (await client.get("/api/search", params={"q": "earth", "page": 11, "page_size": 100})).json()
    assert more["items"] == []
    assert route.call_count == 10


async def test_refresh_true_refetches_first_page(client: httpx.AsyncClient, nasa: respx.MockRouter):
    route = mock_search(nasa).mock(
        side_effect=[
            httpx.Response(200, json=nasa_search_payload([nasa_item("A1"), nasa_item("A2")])),
            httpx.Response(200, json=nasa_search_payload([nasa_item("A3"), nasa_item("A1")])),
        ]
    )
    await client.get("/api/search", params={"q": "pluto"})
    resp = await client.get("/api/search", params={"q": "Pluto", "refresh": "true"})

    body = resp.json()
    assert body["source"] == "nasa"
    assert [i["nasa_id"] for i in body["items"]] == ["A3", "A1"]
    assert route.call_count == 2

    cached = (await client.get("/api/search", params={"q": "pluto"})).json()
    assert cached["source"] == "database"
    assert [i["nasa_id"] for i in cached["items"]] == ["A3", "A1"]
    assert route.call_count == 2


async def test_user_edits_survive_nasa_refresh(client: httpx.AsyncClient, nasa: respx.MockRouter):
    mock_search(nasa).mock(
        side_effect=[
            httpx.Response(
                200, json=nasa_search_payload([nasa_item("E1", "Old 1"), nasa_item("E2", "Old 2")])
            ),
            httpx.Response(
                200,
                json=nasa_search_payload(
                    [
                        nasa_item("E1", "NASA new 1", description="new desc"),
                        nasa_item("E2", "NASA new 2"),
                    ]
                ),
            ),
        ]
    )
    items = (await client.get("/api/search", params={"q": "saturn"})).json()["items"]
    e1 = next(i for i in items if i["nasa_id"] == "E1")

    patched = await client.patch(
        f"/api/images/{e1['id']}", json={"title": "Mój tytuł", "keywords": ["własne"]}
    )
    assert patched.status_code == 200
    assert patched.json()["is_modified"] is True

    refreshed = (await client.get("/api/search", params={"q": "saturn", "refresh": True})).json()
    by_id = {i["nasa_id"]: i for i in refreshed["items"]}
    assert by_id["E1"]["title"] == "Mój tytuł"
    assert by_id["E1"]["keywords"] == ["własne"]
    assert by_id["E1"]["description"] == "Description of E1"  # user-modified entry untouched
    assert by_id["E1"]["is_modified"] is True
    assert by_id["E2"]["title"] == "NASA new 2"  # unmodified entry is updated


@pytest.mark.parametrize(
    "failure",
    [
        httpx.Response(500, json={"reason": "boom"}),
        httpx.ConnectError("NASA down"),
        httpx.ReadTimeout("slow"),
        httpx.Response(200, text="not json"),
    ],
)
async def test_nasa_down_uses_database_fallback(
    client: httpx.AsyncClient, nasa: respx.MockRouter, failure
):
    route = mock_search(nasa)
    route.mock(
        return_value=httpx.Response(
            200,
            json=nasa_search_payload(
                [
                    nasa_item("C1", "Crater on the Moon"),
                    nasa_item("C2", "Mars dune", keywords=["Mars"]),
                    nasa_item("C3", "Lunar module", keywords=["Moon", "Apollo"]),
                ]
            ),
        )
    )
    await client.get("/api/search", params={"q": "apollo"})

    if isinstance(failure, Exception):
        route.mock(side_effect=failure)
    else:
        route.mock(return_value=failure)

    resp = await client.get("/api/search", params={"q": "moon"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["source"] == "database-fallback"
    assert body["query"] == "moon"
    # title match (C1), keywords match (C1/C3 have "Moon"); C2 does not match.
    assert sorted(i["nasa_id"] for i in body["items"]) == ["C1", "C3"]
    assert body["total"] == 2
    assert body["has_more"] is False


async def test_database_fallback_ignores_case_of_polish_letters(
    client: httpx.AsyncClient, nasa: respx.MockRouter
):
    for body in (
        {"title": "Łódź z orbity"},
        {"title": "Widok nocny", "keywords": ["ŁÓDŹ"]},
        {"title": "Lodz"},
    ):
        created = await client.post(
            "/api/images", json={"image_url": "https://example.com/x.jpg", **body}
        )
        assert created.status_code == 201
    mock_search(nasa).mock(side_effect=httpx.ConnectError("down"))

    body = (await client.get("/api/search", params={"q": "łódź"})).json()

    assert body["source"] == "database-fallback"
    assert sorted(image["title"] for image in body["items"]) == ["Widok nocny", "Łódź z orbity"]


async def test_nasa_down_and_nothing_local_returns_502(client: httpx.AsyncClient, nasa: respx.MockRouter):
    mock_search(nasa).mock(side_effect=httpx.ConnectError("down"))
    resp = await client.get("/api/search", params={"q": "nebula"})
    assert resp.status_code == 502
    assert "NASA" in resp.json()["detail"]


async def test_failed_nasa_search_is_not_cached(client: httpx.AsyncClient, nasa: respx.MockRouter):
    route = mock_search(nasa)
    route.mock(side_effect=httpx.ConnectError("down"))
    assert (await client.get("/api/search", params={"q": "comet"})).status_code == 502

    route.mock(return_value=httpx.Response(200, json=nasa_search_payload([nasa_item("K1")])))
    body = (await client.get("/api/search", params={"q": "comet"})).json()
    assert body["source"] == "nasa"
    assert route.call_count == 2


async def test_refresh_with_nasa_down_serves_cached_results(
    client: httpx.AsyncClient, nasa: respx.MockRouter
):
    route = mock_search(nasa)
    route.mock(return_value=httpx.Response(200, json=nasa_search_payload([nasa_item("R1")])))
    await client.get("/api/search", params={"q": "venus"})
    route.mock(side_effect=httpx.ConnectError("down"))

    body = (await client.get("/api/search", params={"q": "venus", "refresh": True})).json()
    assert body["source"] == "database-fallback"
    assert [i["nasa_id"] for i in body["items"]] == ["R1"]


async def test_next_page_with_nasa_down_returns_502(client: httpx.AsyncClient, nasa: respx.MockRouter):
    route = mock_search(nasa)
    route.mock(side_effect=nasa_pages("P", total_hits=300))
    await client.get("/api/search", params={"q": "jupiter"})
    route.mock(side_effect=httpx.ConnectError("down"))

    resp = await client.get("/api/search", params={"q": "jupiter", "page": 2, "page_size": 100})
    assert resp.status_code == 502

    # Cached pages still work.
    ok = await client.get("/api/search", params={"q": "jupiter", "page": 1, "page_size": 100})
    assert ok.status_code == 200 and len(ok.json()["items"]) == 100


async def test_empty_nasa_result_is_cached(client: httpx.AsyncClient, nasa: respx.MockRouter):
    route = mock_search(nasa).mock(return_value=httpx.Response(200, json=nasa_search_payload([], 0)))
    first = (await client.get("/api/search", params={"q": "qwertyuiop"})).json()
    assert first == {
        "items": [],
        "total": 0,
        "page": 1,
        "page_size": 24,
        "has_more": False,
        "query": "qwertyuiop",
        "source": "nasa",
    }
    second = (await client.get("/api/search", params={"q": "qwertyuiop"})).json()
    assert second["source"] == "database"
    assert route.call_count == 1


async def test_nasa_urls_with_spaces_are_encoded(client: httpx.AsyncClient, nasa: respx.MockRouter):
    item = nasa_item("ID WITH SPACE")
    item["links"][0]["href"] = "http://images-assets.nasa.gov/image/ID WITH SPACE/ID WITH SPACE~thumb.jpg"
    mock_search(nasa).mock(return_value=httpx.Response(200, json=nasa_search_payload([item])))

    image = (await client.get("/api/search", params={"q": "spaces"})).json()["items"][0]
    assert image["thumb_url"] == (
        "https://images-assets.nasa.gov/image/ID%20WITH%20SPACE/ID%20WITH%20SPACE~thumb.jpg"
    )
    assert image["image_url"] == (
        "https://images-assets.nasa.gov/image/ID%20WITH%20SPACE/ID%20WITH%20SPACE~medium.jpg"
    )


@pytest.mark.parametrize(
    "params",
    [
        {"q": ""},
        {"q": "    "},
        {},
        {"q": "moon", "page": 0},
        {"q": "moon", "page_size": 0},
        {"q": "moon", "page_size": 101},
        {"q": "x" * 201},
    ],
)
async def test_search_validation_errors(client: httpx.AsyncClient, nasa: respx.MockRouter, params):
    route = mock_search(nasa)
    resp = await client.get("/api/search", params=params)
    assert resp.status_code == 422
    assert "detail" in resp.json()
    assert route.call_count == 0


async def test_concurrent_first_searches_do_not_fail(client: httpx.AsyncClient, nasa: respx.MockRouter):
    """Two simultaneous misses for the same query (e.g. React StrictMode double effects) both succeed."""
    import asyncio

    route = mock_search(nasa).mock(side_effect=nasa_pages("Z", total_hits=40))
    responses = await asyncio.gather(
        *(client.get("/api/search", params={"q": "aurora"}) for _ in range(3))
    )
    assert [r.status_code for r in responses] == [200, 200, 200]
    for resp in responses:
        assert [i["nasa_id"] for i in resp.json()["items"]] == [f"Z{i:04d}" for i in range(24)]
    library = (await client.get("/api/images", params={"page_size": 1})).json()
    assert library["total"] == 40  # no duplicated images
    assert route.call_count >= 1
