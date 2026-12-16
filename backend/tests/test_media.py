"""`GET /api/images/{id}/file`: streaming proxy, disk cache, SSRF allowlist."""

from pathlib import Path

import httpx
import pytest
import respx

from app.config import Settings
from app.services.urls import is_proxy_allowed
from tests.conftest import ASSETS, mock_search, nasa_item, nasa_search_payload

JPEG = b"\xff\xd8\xff\xe0" + bytes(range(256)) * 600 + b"\xff\xd9"  # ~150 KiB -> several 64 KiB chunks


def cache_files(settings: Settings) -> list[Path]:
    root = Path(settings.media_cache_dir)
    return sorted(p for p in root.iterdir() if p.is_file())


def tmp_files(settings: Settings) -> list[Path]:
    return list((Path(settings.media_cache_dir) / ".tmp").iterdir())


async def seed_nasa_image(client: httpx.AsyncClient, nasa: respx.MockRouter, item: dict | None = None) -> dict:
    mock_search(nasa).mock(
        return_value=httpx.Response(200, json=nasa_search_payload([item or nasa_item("PIA100")]))
    )
    return (await client.get("/api/search", params={"q": "media"})).json()["items"][0]


def assets_route(nasa: respx.MockRouter) -> respx.Route:
    return nasa.route(method="GET", host="images-assets.nasa.gov")


async def test_proxy_streams_caches_and_serves_from_disk(
    client: httpx.AsyncClient, nasa: respx.MockRouter, settings: Settings
):
    image = await seed_nasa_image(client, nasa)
    upstream = assets_route(nasa).mock(
        return_value=httpx.Response(200, content=JPEG, headers={"content-type": "image/jpeg"})
    )

    first = await client.get(image["thumb_src"])
    assert first.status_code == 200
    assert first.content == JPEG
    assert first.headers["content-type"] == "image/jpeg"
    assert first.headers["cache-control"] == "public, max-age=86400"
    assert first.headers["x-media-cache"] == "miss"
    assert upstream.call_count == 1
    assert str(upstream.calls.last.request.url) == f"{ASSETS}/PIA100/PIA100~thumb.jpg"

    files = cache_files(settings)
    assert len(files) == 2  # bytes + content-type sidecar
    data_file = next(p for p in files if p.suffix != ".type")
    assert data_file.read_bytes() == JPEG
    assert tmp_files(settings) == []

    second = await client.get(image["thumb_src"])
    assert second.status_code == 200
    assert second.content == JPEG
    assert second.headers["content-type"] == "image/jpeg"
    assert second.headers["cache-control"] == "public, max-age=86400"
    assert second.headers["content-length"] == str(len(JPEG))
    assert second.headers["x-media-cache"] == "hit"
    assert upstream.call_count == 1  # served from disk, NASA not contacted


async def test_proxy_sends_body_in_chunks(app, client: httpx.AsyncClient, nasa: respx.MockRouter):
    image = await seed_nasa_image(client, nasa)
    assets_route(nasa).mock(
        return_value=httpx.Response(200, content=JPEG, headers={"content-type": "image/jpeg"})
    )

    for expected_cache in ("miss", "hit"):
        messages: list[dict] = []
        path, _, query = image["thumb_src"].partition("?")
        scope = {
            "type": "http",
            "asgi": {"version": "3.0", "spec_version": "2.4"},
            "http_version": "1.1",
            "method": "GET",
            "scheme": "http",
            "path": path,
            "raw_path": path.encode(),
            "query_string": query.encode(),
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
        start = messages[0]
        assert start["status"] == 200
        assert (b"x-media-cache", expected_cache.encode()) in start["headers"]
        bodies = [m["body"] for m in messages[1:] if m.get("body")]
        assert len(bodies) >= 3, "expected the image to be relayed in several 64 KiB chunks"
        assert max(len(b) for b in bodies) <= 64 * 1024
        assert b"".join(bodies) == JPEG


async def test_full_variant_resolves_large_url(client: httpx.AsyncClient, nasa: respx.MockRouter):
    image = await seed_nasa_image(client, nasa)
    nasa.route(method="GET", host="images-api.nasa.gov", path="/asset/PIA100").mock(
        return_value=httpx.Response(
            200,
            json={"collection": {"items": [{"href": f"{ASSETS}/PIA100/PIA100~large.jpg"}]}},
        )
    )
    upstream = assets_route(nasa).mock(
        return_value=httpx.Response(200, content=b"LARGE", headers={"content-type": "image/jpeg"})
    )

    resp = await client.get(image["full_src"])
    assert resp.status_code == 200
    assert resp.content == b"LARGE"
    assert str(upstream.calls.last.request.url) == f"{ASSETS}/PIA100/PIA100~large.jpg"


@pytest.mark.parametrize(
    "image_url",
    [
        "https://example.com/photo.jpg",
        "http://localhost:8000/api/health",
        "http://127.0.0.1/secret",
        "http://169.254.169.254/latest/meta-data/",
        "https://images-assets.nasa.gov.evil.com/x.jpg",
        "https://user:pass@images-assets.nasa.gov/x.jpg",
        "https://images-assets.nasa.gov:8443/x.jpg",
    ],
)
async def test_non_allowlisted_hosts_are_redirected(
    client: httpx.AsyncClient, nasa: respx.MockRouter, settings: Settings, image_url: str
):
    created = (
        await client.post("/api/images", json={"title": "Zewnętrzne", "image_url": image_url})
    ).json()
    resp = await client.get(created["full_src"], follow_redirects=False)
    assert resp.status_code == 307
    assert resp.headers["location"] == image_url
    assert len(nasa.calls) == 0  # the server never fetched the URL
    assert cache_files(settings) == []


def test_allowlist():
    assert is_proxy_allowed("https://images-assets.nasa.gov/image/a~thumb.jpg")
    assert is_proxy_allowed("https://apod.nasa.gov/apod/image/a.jpg")
    assert is_proxy_allowed("http://nasa.gov/a.jpg")
    assert is_proxy_allowed("https://img.youtube.com/vi/x/0.jpg")
    assert is_proxy_allowed("https://i.ytimg.com/vi/x/0.jpg")
    assert is_proxy_allowed("https://i.vimeocdn.com/video/1.jpg")
    assert not is_proxy_allowed("https://www.youtube.com/embed/x")
    assert not is_proxy_allowed("https://evilnasa.gov/a.jpg")
    assert not is_proxy_allowed("ftp://images-assets.nasa.gov/a.jpg")
    assert not is_proxy_allowed("file:///etc/passwd")


async def test_allowlisted_user_url_is_proxied(client: httpx.AsyncClient, nasa: respx.MockRouter):
    created = (
        await client.post(
            "/api/images",
            json={"title": "Z NASA", "image_url": "https://apod.nasa.gov/apod/image/x.png"},
        )
    ).json()
    nasa.route(method="GET", host="apod.nasa.gov").mock(
        return_value=httpx.Response(200, content=b"PNGDATA", headers={"content-type": "application/octet-stream"})
    )
    resp = await client.get(created["full_src"])
    assert resp.status_code == 200
    assert resp.headers["content-type"] == "image/png"  # guessed from the URL for generic types
    assert resp.content == b"PNGDATA"


async def test_missing_url_returns_404(client: httpx.AsyncClient, nasa: respx.MockRouter):
    item = nasa_item("NOLINK")
    item["links"] = []
    image = await seed_nasa_image(client, nasa, item)
    assert image["thumb_src"] is None and image["full_src"] is None
    resp = await client.get(f"/api/images/{image['id']}/file?variant=thumb")
    assert resp.status_code == 404
    assert resp.json()["detail"]
    assert (await client.get("/api/images/999/file")).status_code == 404
    assert (await client.get(f"/api/images/{image['id']}/file?variant=huge")).status_code == 422


@pytest.mark.parametrize("status,expected", [(404, 404), (403, 404), (500, 502), (503, 502)])
async def test_upstream_errors(client: httpx.AsyncClient, nasa: respx.MockRouter, settings: Settings, status, expected):
    image = await seed_nasa_image(client, nasa)
    assets_route(nasa).mock(return_value=httpx.Response(status, text="error"))
    resp = await client.get(image["thumb_src"])
    assert resp.status_code == expected
    assert "detail" in resp.json()
    assert cache_files(settings) == []


async def test_upstream_unreachable_is_502(client: httpx.AsyncClient, nasa: respx.MockRouter):
    image = await seed_nasa_image(client, nasa)
    assets_route(nasa).mock(side_effect=httpx.ConnectTimeout("timeout"))
    resp = await client.get(image["thumb_src"])
    assert resp.status_code == 502


class BrokenStream(httpx.AsyncByteStream):
    async def __aiter__(self):
        yield b"\xff\xd8partial"
        raise httpx.ReadError("connection reset by peer")

    async def aclose(self) -> None:
        pass


async def test_interrupted_download_leaves_no_cache_file(
    client: httpx.AsyncClient, nasa: respx.MockRouter, settings: Settings
):
    image = await seed_nasa_image(client, nasa)
    upstream = assets_route(nasa).mock(
        return_value=httpx.Response(200, headers={"content-type": "image/jpeg"}, stream=BrokenStream())
    )
    with pytest.raises(Exception):
        await client.get(image["thumb_src"])
    assert cache_files(settings) == []
    assert tmp_files(settings) == []

    # The next request downloads again and caches the complete file.
    upstream.mock(return_value=httpx.Response(200, content=JPEG, headers={"content-type": "image/jpeg"}))
    resp = await client.get(image["thumb_src"])
    assert resp.content == JPEG
    assert len(cache_files(settings)) == 2


async def test_truncated_download_is_not_cached(
    client: httpx.AsyncClient, nasa: respx.MockRouter, settings: Settings
):
    class ShortStream(httpx.AsyncByteStream):
        async def __aiter__(self):
            yield b"only-part"

    image = await seed_nasa_image(client, nasa)
    assets_route(nasa).mock(
        return_value=httpx.Response(
            200,
            headers={"content-type": "image/jpeg", "content-length": "1000"},
            stream=ShortStream(),
        )
    )
    try:
        await client.get(image["thumb_src"])
    except Exception:
        pass  # the transport may complain about the length mismatch; only the cache matters here
    assert cache_files(settings) == []
    assert tmp_files(settings) == []


async def test_redirects_are_checked_against_allowlist(
    client: httpx.AsyncClient, nasa: respx.MockRouter, settings: Settings
):
    image = await seed_nasa_image(client, nasa)
    route = assets_route(nasa)

    route.mock(return_value=httpx.Response(302, headers={"location": "http://169.254.169.254/meta"}))
    resp = await client.get(image["thumb_src"])
    assert resp.status_code == 502
    assert route.call_count == 1

    route.mock(
        side_effect=[
            httpx.Response(301, headers={"location": "/image/PIA100/moved.jpg"}),
            httpx.Response(200, content=b"MOVED", headers={"content-type": "image/jpeg"}),
        ]
    )
    resp = await client.get(image["thumb_src"])
    assert resp.status_code == 200
    assert resp.content == b"MOVED"
    assert str(route.calls.last.request.url) == "https://images-assets.nasa.gov/image/PIA100/moved.jpg"


@pytest.mark.parametrize("bad_host", ["xn--.nasa.gov", "☃.nasa.gov"])
async def test_unparseable_stored_url_is_404_not_500(
    client: httpx.AsyncClient, nasa: respx.MockRouter, settings: Settings, bad_host: str
):
    # NASA data is not validated like user input, so such a URL can reach the proxy.
    item = nasa_item("BADHOST")
    item["links"] = [{"href": f"https://{bad_host}/image/x~thumb.jpg", "rel": "preview"}]
    image = await seed_nasa_image(client, nasa, item)
    upstream = nasa.route(host__regex=r".*nasa\.gov").mock(return_value=httpx.Response(200, content=b"x"))

    resp = await client.get(image["thumb_src"])
    assert resp.status_code == 404
    assert resp.json()["detail"] == "Nieprawidłowy adres pliku zdjęcia"
    assert upstream.call_count == 0
    assert cache_files(settings) == []


@pytest.mark.parametrize("location", ["https://xn--.nasa.gov/x.jpg", "http://[broken/x.jpg"])
async def test_redirect_to_unparseable_location_is_502(
    client: httpx.AsyncClient, nasa: respx.MockRouter, location: str
):
    image = await seed_nasa_image(client, nasa)
    assets_route(nasa).mock(return_value=httpx.Response(302, headers={"location": location}))
    resp = await client.get(image["thumb_src"])
    assert resp.status_code == 502
    assert resp.json()["detail"]


async def test_non_image_content_is_streamed_but_not_cached(
    client: httpx.AsyncClient, nasa: respx.MockRouter, settings: Settings
):
    image = await seed_nasa_image(client, nasa)
    assets_route(nasa).mock(
        return_value=httpx.Response(200, content=b"<html>oops</html>", headers={"content-type": "text/html"})
    )
    resp = await client.get(image["thumb_src"])
    assert resp.status_code == 200
    assert cache_files(settings) == []


async def test_stale_partial_downloads_are_removed_on_startup(settings: Settings, nasa: respx.MockRouter):
    from app.main import create_app

    tmp_dir = Path(settings.media_cache_dir) / ".tmp"
    tmp_dir.mkdir(parents=True)
    (tmp_dir / "abc.123.part").write_bytes(b"partial")
    application = create_app(settings)
    async with application.router.lifespan_context(application):
        assert list(tmp_dir.iterdir()) == []


async def test_client_disconnect_mid_download_leaves_no_cache_file(
    app, client: httpx.AsyncClient, nasa: respx.MockRouter, settings: Settings
):
    image = await seed_nasa_image(client, nasa)
    assets_route(nasa).mock(
        return_value=httpx.Response(200, content=JPEG, headers={"content-type": "image/jpeg"})
    )
    path, _, query = image["thumb_src"].partition("?")
    scope = {
        "type": "http",
        "asgi": {"version": "3.0", "spec_version": "2.4"},
        "http_version": "1.1",
        "method": "GET",
        "scheme": "http",
        "path": path,
        "raw_path": path.encode(),
        "query_string": query.encode(),
        "root_path": "",
        "headers": [(b"host", b"testserver")],
        "client": ("127.0.0.1", 1234),
        "server": ("testserver", 80),
        "state": {},
    }
    sent_chunks = 0

    async def receive():
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message):
        nonlocal sent_chunks
        if message["type"] == "http.response.body":
            sent_chunks += 1
            if sent_chunks == 2:
                raise OSError("client went away")  # what uvicorn does after a disconnect

    with pytest.raises(Exception):
        await app(scope, receive, send)
    assert sent_chunks == 2
    assert cache_files(settings) == []
    assert tmp_files(settings) == []
