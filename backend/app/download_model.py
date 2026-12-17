"""Install the English -> Polish translation model: `python -m app.download_model`.

Downloads OPUS-MT eng-pol (University of Helsinki, license CC BY 4.0, about 290 MB), checks its
SHA-256 and converts it to the compact CTranslate2 format (about 85 MB) in
`TRANSLATION_MODEL_DIR`. Needed once; the backend itself never downloads the model.
"""

import hashlib
import os
import shutil
import sys
import tempfile
import zipfile
from pathlib import Path

import httpx

from app.config import Settings

MODEL_URL = "https://object.pouta.csc.fi/Tatoeba-MT-models/eng-pol/opus+bt-2021-04-14.zip"
MODEL_SHA256 = "3b7b6311e0c0de40546f62b52baa8f64ac3384c4d3f25f7b5dc8c60a4d37dc99"


def install(target: Path) -> None:
    """Download and convert the model into `target`, unless it is already there."""
    if (target / "model.bin").is_file():
        print(f"Model jest już zainstalowany: {target}")
        return
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=target.parent, prefix=".download-") as tmp:
        work = Path(tmp)
        archive = work / "model.zip"
        _download(archive)
        source, output = work / "source", work / "output"
        with zipfile.ZipFile(archive) as files:
            files.extractall(source)
        print("Konwersja modelu...")
        _convert(source, output)
        for name in ("source.spm", "target.spm", "LICENSE"):
            shutil.copy(source / name, output / name)

        target.mkdir(exist_ok=True)
        # model.bin goes last: its presence means that the installation is complete.
        for file in sorted(output.iterdir(), key=lambda path: path.name == "model.bin"):
            os.replace(file, target / file.name)
    print(f"Gotowe: {target}")


def _download(path: Path) -> None:
    """Save the archive to `path`; stop if it is not exactly the file we expect."""
    print(f"Pobieranie {MODEL_URL}")
    digest = hashlib.sha256()
    try:
        with httpx.stream("GET", MODEL_URL, timeout=60, follow_redirects=True) as response:
            response.raise_for_status()
            with path.open("wb") as file:
                for chunk in response.iter_bytes(1024 * 1024):
                    digest.update(chunk)
                    file.write(chunk)
    except httpx.HTTPError as exc:
        raise SystemExit(f"Nie udało się pobrać modelu: {exc}") from exc
    if digest.hexdigest() != MODEL_SHA256:
        raise SystemExit("Pobrany plik ma inną sumę SHA-256 niż oczekiwana. Nic nie zainstalowano.")


def _convert(source: Path, output: Path) -> None:
    """Convert the original Marian weights to 8-bit CTranslate2."""
    from ctranslate2.converters import OpusMTConverter

    OpusMTConverter(str(source)).convert(str(output), quantization="int8")


if __name__ == "__main__":
    sys.stdout.reconfigure(errors="replace")  # Windows consoles without Polish characters
    install(Path(Settings().translation_model_dir))
