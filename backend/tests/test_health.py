"""`GET /api/health` and CORS configuration."""

import httpx

from app.config import Settings


async def test_health(client: httpx.AsyncClient):
    resp = await client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


async def test_cors_allows_frontend_origin(client: httpx.AsyncClient):
    preflight = await client.options(
        "/api/images",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "PATCH",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert preflight.status_code == 200
    assert preflight.headers["access-control-allow-origin"] == "http://localhost:3000"
    assert "PATCH" in preflight.headers["access-control-allow-methods"]

    simple = await client.get("/api/health", headers={"Origin": "http://localhost:3000"})
    assert simple.headers["access-control-allow-origin"] == "http://localhost:3000"

    other = await client.get("/api/health", headers={"Origin": "http://evil.example"})
    assert "access-control-allow-origin" not in other.headers


def test_cors_origins_are_comma_separated():
    settings = Settings(_env_file=None, cors_origins="http://localhost:3000, http://127.0.0.1:3000 ,")
    assert settings.cors_origins_list == ["http://localhost:3000", "http://127.0.0.1:3000"]
