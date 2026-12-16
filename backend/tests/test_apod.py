"""APOD cache-first by date with the "today not yet published" fallback."""

from datetime import date

import httpx
import pytest
import respx

import app.services.apod as apod_module

TODAY = date(2024, 3, 10)


def apod_payload(day: str, **overrides) -> dict:
    return {
        "date": day,
        "title": f"APOD {day} title",
        "explanation": "Piękna galaktyka.",
        "url": f"https://apod.nasa.gov/apod/image/{day}_small.jpg",
        "hdurl": f"https://apod.nasa.gov/apod/image/{day}_large.jpg",
        "media_type": "image",
        "copyright": "\nJan\nKowalski\n",
        "service_version": "v1",
        **overrides,
    }


@pytest.fixture(autouse=True)
def fixed_today(monkeypatch):
    monkeypatch.setattr(apod_module, "utc_today", lambda: TODAY)


@pytest.fixture
def apod_route(nasa: respx.MockRouter) -> respx.Route:
    return nasa.route(method="GET", host="api.nasa.gov", path="/planetary/apod")


async def test_apod_cache_first(client: httpx.AsyncClient, apod_route: respx.Route):
    apod_route.mock(return_value=httpx.Response(200, json=apod_payload("2024-03-01")))

    resp = await client.get("/api/apod", params={"date": "2024-03-01"})
    assert resp.status_code == 200
    body = resp.json()
    assert body["nasa_id"] == "apod-2024-03-01"
    assert body["source"] == "apod"
    assert body["title"] == "APOD 2024-03-01 title"
    assert body["description"] == "Piękna galaktyka."
    assert body["photographer"] == "Jan Kowalski"
    assert body["date_created"] == "2024-03-01T00:00:00Z"
    assert body["media_type"] == "image"
    assert body["thumb_url"] == "https://apod.nasa.gov/apod/image/2024-03-01_small.jpg"
    assert body["image_url"] == "https://apod.nasa.gov/apod/image/2024-03-01_large.jpg"
    assert body["thumb_src"] and body["full_src"]

    params = apod_route.calls.last.request.url.params
    assert params["api_key"] == "TEST_KEY"
    assert params["date"] == "2024-03-01"
    assert params["thumbs"] == "true"

    again = await client.get("/api/apod", params={"date": "2024-03-01"})
    assert again.json() == body
    assert apod_route.call_count == 1  # second request served from the database


async def test_apod_defaults_to_today(client: httpx.AsyncClient, apod_route: respx.Route):
    apod_route.mock(return_value=httpx.Response(200, json=apod_payload("2024-03-10")))
    body = (await client.get("/api/apod")).json()
    assert body["nasa_id"] == "apod-2024-03-10"
    assert apod_route.calls.last.request.url.params["date"] == "2024-03-10"
    await client.get("/api/apod")
    assert apod_route.call_count == 1


@pytest.mark.parametrize("status", [400, 404])
async def test_today_not_published_falls_back_to_previous_day(
    client: httpx.AsyncClient, apod_route: respx.Route, status: int
):
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.params["date"] == "2024-03-10":
            return httpx.Response(status, json={"code": status, "msg": "Date must be between..."})
        return httpx.Response(200, json=apod_payload(request.url.params["date"]))

    apod_route.mock(side_effect=handler)

    body = (await client.get("/api/apod")).json()
    assert body["nasa_id"] == "apod-2024-03-09"
    requested = [c.request.url.params["date"] for c in apod_route.calls]
    assert requested == ["2024-03-10", "2024-03-09"]

    # Next request: yesterday comes from the DB and today's "missing" answer is remembered briefly.
    again = (await client.get("/api/apod")).json()
    assert again["nasa_id"] == "apod-2024-03-09"
    assert apod_route.call_count == 2


async def test_previous_day_fallback_uses_cache(client: httpx.AsyncClient, apod_route: respx.Route):
    apod_route.mock(return_value=httpx.Response(200, json=apod_payload("2024-03-09")))
    await client.get("/api/apod", params={"date": "2024-03-09"})
    apod_route.mock(return_value=httpx.Response(404, json={"msg": "not yet"}))

    body = (await client.get("/api/apod", params={"date": "2024-03-10"})).json()
    assert body["nasa_id"] == "apod-2024-03-09"
    assert [c.request.url.params["date"] for c in apod_route.calls] == ["2024-03-09", "2024-03-10"]


async def test_missing_past_date_is_404(client: httpx.AsyncClient, apod_route: respx.Route):
    apod_route.mock(return_value=httpx.Response(404, json={"msg": "No data available"}))
    resp = await client.get("/api/apod", params={"date": "2020-01-01"})
    assert resp.status_code == 404
    assert apod_route.call_count == 1


async def test_apod_video_uses_thumbnail(client: httpx.AsyncClient, apod_route: respx.Route):
    apod_route.mock(
        return_value=httpx.Response(
            200,
            json=apod_payload(
                "2024-03-05",
                media_type="video",
                url="https://www.youtube.com/embed/abc123?rel=0",
                hdurl=None,
                thumbnail_url="https://img.youtube.com/vi/abc123/0.jpg",
            ),
        )
    )
    body = (await client.get("/api/apod", params={"date": "2024-03-05"})).json()
    assert body["media_type"] == "video"
    assert body["thumb_url"] == "https://img.youtube.com/vi/abc123/0.jpg"
    assert body["image_url"] == "https://www.youtube.com/embed/abc123?rel=0"
    assert body["thumb_src"] and body["full_src"]


@pytest.mark.parametrize("value", ["2024-03-11", "1995-06-15", "not-a-date", "2024-02-30"])
async def test_apod_invalid_dates(client: httpx.AsyncClient, apod_route: respx.Route, value: str):
    resp = await client.get("/api/apod", params={"date": value})
    assert resp.status_code == 422
    assert apod_route.call_count == 0


async def test_apod_nasa_down(client: httpx.AsyncClient, apod_route: respx.Route):
    apod_route.mock(side_effect=httpx.ConnectError("down"))
    resp = await client.get("/api/apod", params={"date": "2024-03-01"})
    assert resp.status_code == 502
    assert "APOD" in resp.json()["detail"]

    apod_route.mock(return_value=httpx.Response(429, json={"error": "OVER_RATE_LIMIT"}))
    resp = await client.get("/api/apod", params={"date": "2024-03-01"})
    assert resp.status_code == 502


async def test_apod_default_offline_returns_latest_cached(client: httpx.AsyncClient, apod_route: respx.Route):
    apod_route.mock(return_value=httpx.Response(200, json=apod_payload("2024-03-02")))
    await client.get("/api/apod", params={"date": "2024-03-02"})
    apod_route.mock(side_effect=httpx.ConnectError("down"))

    body = (await client.get("/api/apod")).json()
    assert body["nasa_id"] == "apod-2024-03-02"
