"""NDJSON search stream (`GET /api/search/stream`)."""

import json

import httpx
import pytest
import respx

from tests.conftest import mock_search, nasa_pages


def parse_ndjson(text: str) -> list[dict]:
    lines = text.split("\n")
    assert lines[-1] == "", "stream must end with a newline"
    return [json.loads(line) for line in lines[:-1]]


async def test_stream_emits_meta_items_done_in_order(client: httpx.AsyncClient, nasa: respx.MockRouter):
    route = mock_search(nasa).mock(side_effect=nasa_pages("S", total_hits=30))

    resp = await client.get("/api/search/stream", params={"q": " Pluto ", "page_size": 10})

    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith("application/x-ndjson")
    assert resp.headers["cache-control"] == "no-cache"
    assert resp.headers["x-accel-buffering"] == "no"

    events = parse_ndjson(resp.text)
    assert [e["type"] for e in events] == ["meta"] + ["item"] * 10 + ["done"]
    assert events[0] == {
        "type": "meta",
        "query": "pluto",
        "source": "nasa",
        "total": 30,
        "page": 1,
        "page_size": 10,
        "has_more": True,
    }
    items = events[1:-1]
    assert [e["index"] for e in items] == list(range(10))
    assert [e["item"]["nasa_id"] for e in items] == [f"S{i:04d}" for i in range(10)]
    assert items[0]["item"]["thumb_src"].endswith("/file?variant=thumb")
    assert events[-1] == {"type": "done", "count": 10}
    assert route.call_count == 1

    # Same cache-first logic as /api/search: the second request is served from the database.
    again = parse_ndjson((await client.get("/api/search/stream", params={"q": "pluto", "page": 3, "page_size": 10})).text)
    assert again[0]["source"] == "database"
    assert again[0]["has_more"] is False
    assert len(again) == 12
    assert route.call_count == 1


async def test_stream_error_line_when_nasa_down_and_nothing_local(
    client: httpx.AsyncClient, nasa: respx.MockRouter
):
    mock_search(nasa).mock(side_effect=httpx.ConnectError("down"))
    resp = await client.get("/api/search/stream", params={"q": "quasar"})
    assert resp.status_code == 200
    events = parse_ndjson(resp.text)
    assert len(events) == 1
    assert events[0]["type"] == "error"
    assert "NASA" in events[0]["detail"]


async def test_stream_validation_error_is_plain_422(client: httpx.AsyncClient, nasa: respx.MockRouter):
    resp = await client.get("/api/search/stream", params={"q": "   "})
    assert resp.status_code == 422
    assert resp.json()["detail"]

    resp = await client.get("/api/search/stream", params={"q": "moon", "page_size": 500})
    assert resp.status_code == 422


async def test_stream_generator_yields_one_chunk_per_event(app, nasa: respx.MockRouter):
    """Each NDJSON event is sent as its own ASGI body message (flushed separately)."""
    mock_search(nasa).mock(side_effect=nasa_pages("G", total_hits=5))
    messages: list[dict] = []
    scope = {
        "type": "http",
        "asgi": {"version": "3.0", "spec_version": "2.4"},
        "http_version": "1.1",
        "method": "GET",
        "scheme": "http",
        "path": "/api/search/stream",
        "raw_path": b"/api/search/stream",
        "query_string": b"q=galaxy",
        "root_path": "",
        "headers": [(b"host", b"testserver")],
        "client": ("127.0.0.1", 1234),
        "server": ("testserver", 80),
        "state": {},
    }

    async def receive():
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message):
        messages.append(message)

    await app(scope, receive, send)

    bodies = [m["body"] for m in messages if m["type"] == "http.response.body" and m.get("body")]
    assert len(bodies) == 1 + 5 + 1  # meta, 5 items, done
    assert all(body.endswith(b"\n") and body.count(b"\n") == 1 for body in bodies)


def stream_scope(query_string: bytes) -> dict:
    return {
        "type": "http",
        "asgi": {"version": "3.0", "spec_version": "2.4"},
        "http_version": "1.1",
        "method": "GET",
        "scheme": "http",
        "path": "/api/search/stream",
        "raw_path": b"/api/search/stream",
        "query_string": query_string,
        "root_path": "",
        "headers": [(b"host", b"testserver")],
        "client": ("127.0.0.1", 1234),
        "server": ("testserver", 80),
        "state": {},
    }


async def test_stream_sends_meta_before_reading_items(app, nasa: respx.MockRouter, monkeypatch):
    """meta leaves as soon as the cache/NASA step is done; each item is read from the DB
    cursor and serialized only right before it is sent (no fully buffered page)."""
    from app.routers import search as search_router

    log: list[tuple[str, str]] = []

    class SpyImageOut(search_router.ImageOut):
        @classmethod
        def model_validate(cls, obj, *args, **kwargs):
            log.append(("serialize", obj.nasa_id))
            return super().model_validate(obj, *args, **kwargs)

    monkeypatch.setattr(search_router, "ImageOut", SpyImageOut)
    mock_search(nasa).mock(side_effect=nasa_pages("L", total_hits=3))

    async def receive():
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message):
        if message["type"] == "http.response.body" and message.get("body"):
            log.append(("send", json.loads(message["body"])["type"]))

    await app(stream_scope(b"q=lazy"), receive, send)

    assert log == [
        ("send", "meta"),
        ("serialize", "L0000"),
        ("send", "item"),
        ("serialize", "L0001"),
        ("send", "item"),
        ("serialize", "L0002"),
        ("send", "item"),
        ("send", "done"),
    ]


async def test_stream_client_disconnect_releases_db_connection(app, nasa: respx.MockRouter):
    mock_search(nasa).mock(side_effect=nasa_pages("X", total_hits=10))
    sent = 0

    async def receive():
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message):
        nonlocal sent
        if message["type"] == "http.response.body":
            sent += 1
            if sent == 3:  # meta and one item delivered, then the client goes away
                raise OSError("client went away")

    with pytest.raises(Exception):
        await app(stream_scope(b"q=gone"), receive, send)
    assert sent == 3
    assert app.state.engine.pool.checkedout() == 0

    # The app keeps working and the query was cached by the interrupted request.
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
        events = parse_ndjson((await client.get("/api/search/stream", params={"q": "gone"})).text)
    assert events[0]["source"] == "database"
    assert events[-1] == {"type": "done", "count": 10}
