"""English -> Polish machine translation of NASA descriptions, done on this computer.

`TranslationService.translate_image` is the entry point. A description is translated when it is
first requested and stored in `image_translations`; later requests read it from the database.
The original text in `images` is never changed.

`LocalModel` runs the OPUS-MT model on the CPU with CTranslate2. Its files are installed once
with `python -m app.download_model`; without them everything else works and only the
translation endpoint answers 503.
"""

import asyncio
import hashlib
import logging
from pathlib import Path
from typing import Any, Protocol

import anyio
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.db import utcnow
from app.models import Image, ImageSource, ImageTranslation
from app.services.errors import InvalidInputError, TranslationUnavailableError
from app.services.images import get_image_or_404
from app.services.translation_text import translate_text

logger = logging.getLogger(__name__)

# Part of the cache key: raise it when the model or `translation_text` changes, and stored
# translations are made again.
TRANSLATION_VERSION = "opus+bt-2021-04-14/1"


class TranslationModel(Protocol):
    def translate(self, sentences: list[str]) -> list[str]: ...


class LocalModel:
    """OPUS-MT model loaded from disk on first use (about 0.5 s) and then kept in memory.

    Blocking: call it from a worker thread, one call at a time.
    """

    def __init__(self, directory: str | Path) -> None:
        self._directory = Path(directory)
        self._loaded: tuple[Any, Any, Any] | None = None

    def translate(self, sentences: list[str]) -> list[str]:
        translator, source, target = self._load()
        results = translator.translate_batch(
            [[*source.encode(sentence, out_type=str), "</s>"] for sentence in sentences],
            beam_size=4,
            max_batch_size=8,
            max_decoding_length=512,
        )
        return [target.decode(result.hypotheses[0]) for result in results]

    def _load(self) -> tuple[Any, Any, Any]:
        """The translator and the tokenizers of both languages."""
        if self._loaded is None:
            if not (self._directory / "model.bin").is_file():
                raise TranslationUnavailableError(
                    "Model tłumaczenia nie jest zainstalowany. "
                    "Uruchom w katalogu backend: python -m app.download_model"
                )
            # Imported here so that the server starts quickly and without loading the libraries.
            import ctranslate2
            import sentencepiece

            try:
                self._loaded = (
                    ctranslate2.Translator(str(self._directory), device="cpu", compute_type="int8"),
                    sentencepiece.SentencePieceProcessor(model_file=str(self._directory / "source.spm")),
                    sentencepiece.SentencePieceProcessor(model_file=str(self._directory / "target.spm")),
                )
            except (RuntimeError, OSError, ValueError) as exc:
                logger.exception("Cannot load the translation model from %s", self._directory)
                raise TranslationUnavailableError(
                    "Nie udało się wczytać modelu tłumaczenia. Usuń katalog modelu "
                    "i uruchom ponownie: python -m app.download_model"
                ) from exc
        return self._loaded


class TranslationService:
    """Translations with their database cache; one instance is shared by the whole app."""

    def __init__(
        self, sessionmaker: async_sessionmaker[AsyncSession], model: TranslationModel
    ) -> None:
        self._sessionmaker = sessionmaker
        self._model = model
        # One translation at a time: it already uses several CPU cores, and a repeated request
        # for the same image finds the stored result instead of translating again.
        self._lock = asyncio.Lock()

    async def translate_image(self, image_id: int) -> str | None:
        """Polish description of a NASA/APOD image, or None when it has no description."""
        async with self._lock:
            async with self._sessionmaker() as session:
                image = await get_image_or_404(session, image_id)
                _check_translatable(image)
                if not image.description:
                    return None
                source_hash = _source_hash(image.description)
                stored = await session.get(ImageTranslation, image_id)
                if stored is not None and stored.source_hash == source_hash:
                    return stored.description
            # The session is closed here: no DB connection is held during the slow part.
            translated = await anyio.to_thread.run_sync(
                translate_text, image.description, self._model.translate
            )
            await self._store(image_id, source_hash, translated)
            return translated

    async def _store(self, image_id: int, source_hash: str, translated: str) -> None:
        async with self._sessionmaker() as session:
            await get_image_or_404(session, image_id)  # may have been deleted in the meantime
            await session.merge(
                ImageTranslation(
                    image_id=image_id,
                    source_hash=source_hash,
                    description=translated,
                    created_at=utcnow(),
                )
            )
            try:
                await session.commit()
            except IntegrityError:
                # Deleted or translated by another process just now; the result is still good.
                await session.rollback()


def _check_translatable(image: Image) -> None:
    """Only untouched NASA texts are known to be in English."""
    if image.source == ImageSource.user or image.is_modified:
        raise InvalidInputError("Tłumaczone są tylko oryginalne opisy z NASA")


def _source_hash(description: str) -> str:
    """Changes with the original text, so an outdated translation is recognized."""
    return hashlib.sha256(f"{TRANSLATION_VERSION}\n{description}".encode()).hexdigest()
