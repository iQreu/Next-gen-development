"""`GET /api/images/{id}/translation`: cached machine translation of NASA descriptions."""

import asyncio
import hashlib
import io
import zipfile
from pathlib import Path

import httpx
import pytest
import respx
from sqlalchemy import func, select

from app import download_model
from app.config import Settings
from app.models import ImageTranslation
from app.services.translation import LocalModel, TranslationService
from tests.conftest import mock_search, nasa_item, nasa_search_payload


class FakeModel:
    """Replaces only the neural network; splitting, caching and the API are real."""

    def __init__(self) -> None:
        self.calls = 0

    def translate(self, sentences: list[str]) -> list[str]:
        self.calls += 1
        return [f"pl({sentence})" for sentence in sentences]


@pytest.fixture
def model(app) -> FakeModel:
    fake = FakeModel()
    app.state.translation = TranslationService(app.state.sessionmaker, fake)
    return fake


async def add_nasa_image(client: httpx.AsyncClient, nasa: respx.MockRouter, **data) -> int:
    """Import one NASA image through a search (again with new data if it is already there)."""
    data.setdefault("description", "The rover studies a rock.")  # a headline is not translated
    payload = nasa_search_payload([nasa_item("PIA1", **data)])
    nasa.routes.clear()
    mock_search(nasa).mock(return_value=httpx.Response(200, json=payload))
    resp = await client.get("/api/search", params={"q": "mars", "refresh": True})
    return resp.json()["items"][0]["id"]


async def stored_translations(app) -> int:
    async with app.state.sessionmaker() as session:
        return await session.scalar(select(func.count()).select_from(ImageTranslation))


async def test_description_is_translated(client, nasa, model):
    image_id = await add_nasa_image(client, nasa, description="First one. Second one.")

    resp = await client.get(f"/api/images/{image_id}/translation")

    assert resp.status_code == 200
    assert resp.json() == {"description": "pl(First one.) pl(Second one.)"}


async def test_original_description_is_untouched(client, nasa, model):
    image_id = await add_nasa_image(client, nasa, description="First one.")
    before = (await client.get("/api/images", params={"q": "First"})).json()["items"][0]

    await client.get(f"/api/images/{image_id}/translation")

    assert (await client.get("/api/images", params={"q": "First"})).json()["items"][0] == before


async def test_second_request_is_served_from_database(client, nasa, model):
    image_id = await add_nasa_image(client, nasa)

    first = await client.get(f"/api/images/{image_id}/translation")
    second = await client.get(f"/api/images/{image_id}/translation")

    assert second.json() == first.json()
    assert model.calls == 1


async def test_changed_nasa_description_is_translated_again(client, app, nasa, model):
    image_id = await add_nasa_image(client, nasa, description="Old text.")
    await client.get(f"/api/images/{image_id}/translation")
    assert await add_nasa_image(client, nasa, description="New text.") == image_id

    resp = await client.get(f"/api/images/{image_id}/translation")

    assert resp.json() == {"description": "pl(New text.)"}
    assert await stored_translations(app) == 1


async def test_parallel_requests_translate_once(client, nasa, model):
    image_id = await add_nasa_image(client, nasa)

    responses = await asyncio.gather(
        *(client.get(f"/api/images/{image_id}/translation") for _ in range(5))
    )

    assert [r.status_code for r in responses] == [200] * 5
    assert model.calls == 1


async def test_image_without_description(client, nasa, model):
    image_id = await add_nasa_image(client, nasa, description=None)

    resp = await client.get(f"/api/images/{image_id}/translation")

    assert resp.status_code == 200
    assert resp.json() == {"description": None}
    assert model.calls == 0


async def test_unknown_image_is_404(client, model):
    assert (await client.get("/api/images/999/translation")).status_code == 404


async def test_user_image_is_not_translated(client, model):
    body = {"title": "Moje", "image_url": "https://example.com/a.jpg", "description": "Po polsku."}
    image_id = (await client.post("/api/images", json=body)).json()["id"]

    assert (await client.get(f"/api/images/{image_id}/translation")).status_code == 422
    assert model.calls == 0


async def test_edited_nasa_image_is_not_translated(client, nasa, model):
    image_id = await add_nasa_image(client, nasa)
    await client.patch(f"/api/images/{image_id}", json={"description": "Mój opis."})

    assert (await client.get(f"/api/images/{image_id}/translation")).status_code == 422
    assert model.calls == 0


async def test_deleting_image_deletes_its_translation(client, app, nasa, model):
    image_id = await add_nasa_image(client, nasa)
    await client.get(f"/api/images/{image_id}/translation")
    assert await stored_translations(app) == 1

    assert (await client.delete(f"/api/images/{image_id}")).status_code == 204

    assert await stored_translations(app) == 0


async def test_image_deleted_while_translating(client, app, nasa):
    class SlowModel(FakeModel):
        def translate(self, sentences: list[str]) -> list[str]:
            asyncio.run_coroutine_threadsafe(client.delete(f"/api/images/{image_id}"), loop).result(5)
            return super().translate(sentences)

    loop = asyncio.get_running_loop()
    app.state.translation = TranslationService(app.state.sessionmaker, SlowModel())
    image_id = await add_nasa_image(client, nasa)

    assert (await client.get(f"/api/images/{image_id}/translation")).status_code == 404
    assert await stored_translations(app) == 0


async def test_missing_model_is_503_with_instructions(client, nasa):
    image_id = await add_nasa_image(client, nasa)

    resp = await client.get(f"/api/images/{image_id}/translation")

    assert resp.status_code == 503
    assert "python -m app.download_model" in resp.json()["detail"]


async def test_damaged_model_is_503(client, nasa, settings: Settings):
    directory = Path(settings.translation_model_dir)
    directory.mkdir(parents=True)
    (directory / "model.bin").write_bytes(b"broken")
    image_id = await add_nasa_image(client, nasa)

    assert (await client.get(f"/api/images/{image_id}/translation")).status_code == 503


# --- downloading the model -------------------------------------------------------------


def test_download_with_wrong_checksum_is_rejected(tmp_path: Path, nasa: respx.MockRouter):
    nasa.get(download_model.MODEL_URL).mock(return_value=httpx.Response(200, content=b"tampered"))
    target = tmp_path / "model"

    with pytest.raises(SystemExit, match="SHA-256"):
        download_model.install(target)

    assert not target.exists()
    assert list(tmp_path.iterdir()) == []


def test_download_converts_and_installs(tmp_path: Path, nasa: respx.MockRouter, monkeypatch):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        for name in ("source.spm", "target.spm", "LICENSE"):
            archive.writestr(name, name)
    monkeypatch.setattr(download_model, "MODEL_SHA256", hashlib.sha256(buffer.getvalue()).hexdigest())
    nasa.get(download_model.MODEL_URL).mock(
        return_value=httpx.Response(200, content=buffer.getvalue())
    )

    def convert(source: Path, output: Path) -> None:
        assert (source / "source.spm").is_file()
        output.mkdir()
        (output / "model.bin").write_text("converted")

    monkeypatch.setattr(download_model, "_convert", convert)
    target = tmp_path / "models" / "en-pl"

    download_model.install(target)

    names = {path.name for path in target.iterdir()}
    assert names == {"model.bin", "source.spm", "target.spm", "LICENSE"}
    assert [path.name for path in target.parent.iterdir()] == ["en-pl"]


def test_installed_model_is_not_downloaded_again(tmp_path: Path, nasa: respx.MockRouter):
    (tmp_path / "model.bin").write_text("already here")

    download_model.install(tmp_path)  # any request would fail the test

    assert (tmp_path / "model.bin").read_text() == "already here"


# --- the real model --------------------------------------------------------------------

INSTALLED = Path(__file__).parent.parent / "models" / "opus-mt-en-pl"


@pytest.mark.skipif(not (INSTALLED / "model.bin").is_file(), reason="translation model not installed")
def test_real_model_translates_to_polish():
    [result] = LocalModel(INSTALLED).translate(["The rover will land on Mars."])

    assert result == "Łazik wyląduje na Marsie."
