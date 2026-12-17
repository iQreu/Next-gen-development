# ScienceNet: backend (FastAPI)

API portalu ScienceNet. Pośredniczy w dostępie do NASA Image and Video Library i APOD, działa w trybie
cache-first (SQLite) i udostępnia CRUD zdjęć oraz kolekcji. Kontrakt API opisuje `../docs/SPEC.md`.

Stos: FastAPI, SQLAlchemy 2 (async) + aiosqlite, httpx (jeden współdzielony `AsyncClient`),
pydantic-settings, pytest + pytest-asyncio + respx.

## Uruchomienie

Wymagany Python 3.12+.

Windows (PowerShell lub Git Bash):

```bash
cd backend
python -m venv .venv
.venv/Scripts/pip install -r requirements.txt
.venv/Scripts/python -m app.download_model   # raz: model tłumaczenia EN-PL, opcjonalnie
cp .env.example .env            # opcjonalnie, domyślne wartości działają bez pliku .env
.venv/Scripts/uvicorn app.main:app --reload --port 8000
```

Linux/macOS: to samo, tylko z `.venv/bin/` zamiast `.venv/Scripts/`.

Dokumentacja OpenAPI: http://localhost:8000/docs. Tabele powstają przy starcie (`create_all` w lifespan),
plik bazy `sciencenet.db` i katalog `media_cache/` tworzą się w bieżącym katalogu.

## Testy

```bash
cd backend
.venv/Scripts/python -m pytest
```

Testy nie korzystają z sieci: każde wywołanie NASA jest mockowane przez `respx`, a niedopasowane żądanie
oznacza błąd testu. Każdy test dostaje własną tymczasową bazę SQLite i własny katalog cache.

## Konfiguracja (`.env`)

| Zmienna | Domyślnie | Opis |
|---------|-----------|------|
| `DATABASE_URL` | `sqlite+aiosqlite:///./sciencenet.db` | baza danych |
| `NASA_API_KEY` | `DEMO_KEY` | klucz do APOD (DEMO_KEY ma niskie limity, własny: https://api.nasa.gov) |
| `NASA_IMAGES_BASE_URL` | `https://images-api.nasa.gov` | NASA Image and Video Library |
| `NASA_APOD_URL` | `https://api.nasa.gov/planetary/apod` | APOD |
| `CORS_ORIGINS` | `http://localhost:3000` | dozwolone originy, rozdzielone przecinkami |
| `MEDIA_CACHE_DIR` | `./media_cache` | dyskowy cache bajtów zdjęć |
| `TRANSLATION_MODEL_DIR` | `./models/opus-mt-en-pl` | model tłumaczenia opisów |
| `HTTP_TIMEOUT_SECONDS` | `20` | timeout zapytań do NASA |

## Struktura

```
app/
  main.py            create_app(): lifespan (engine, create_all, wspólny httpx.AsyncClient), CORS, routery
  config.py          Settings (pydantic-settings)
  db.py              silnik async, sesje, typ UTCDateTime, PRAGMA foreign_keys=ON dla SQLite
  models.py          images, image_translations, search_queries, search_results, collections, collection_items
  schemas.py         schematy Pydantic v2 (Image, Page, SearchResponse, Collection...)
  download_model.py  instalacja modelu tłumaczenia (python -m app.download_model)
  deps.py            zależności FastAPI (sesja, klienci NASA, media)
  services/
    nasa_images.py   klient NASA Image Library (search, asset manifest), mapowanie wyników
    search.py        logika cache-first, upsert po nasa_id, dociąganie stron, fallback
    apod.py          APOD cache-first z cofnięciem o dzień
    images.py        CRUD zdjęć, leniwe ustalanie dużego URL
    collections.py   CRUD kolekcji i ich elementów
    media.py         strumieniowe proxy bajtów zdjęć + cache dyskowy
    translation.py   tłumaczenie opisów EN-PL: lokalny model i zapis w bazie
    translation_text.py  podział opisu na zdania, ochrona adresów i haseł
    urls.py          kodowanie URL-i NASA, allowlista SSRF
  routers/           health, search, apod, images, collections
tests/               pytest (NASA w pełni zamockowana)
```

## Zachowanie w szczegółach

### Wyszukiwanie (`/api/search`, `/api/search/stream`)

- Klucz cache to znormalizowane zapytanie (małe litery, przycięte, zwinięte spacje). Puste zapytanie
  albo dłuższe niż 200 znaków daje 422.
- Brak w bazie: strona 1 z NASA (100 wyników) trafia do bazy (`source: "nasa"`). Trafienie: wyniki
  z bazy według `position` (`source: "database"`). Gdy żądana strona wychodzi poza pobrane wyniki,
  a NASA ma ich więcej, backend dociąga kolejne strony NASA, najwyżej 10, czyli 1000 wyników
  (`source: "database+nasa"`). Każda strona jest commitowana osobno, więc w czasie czekania na NASA
  baza nie jest zablokowana.
- `refresh=true` pobiera stronę 1 od nowa i odbudowuje listę wyników zapytania.
- Upsert po `nasa_id`: wpisy z `is_modified = true` zachowują pola edytowane przez użytkownika
  (`title`, `description`, `center`, `photographer`, `date_created`, `keywords`).
- Awaria NASA (brak połączenia, timeout, 4xx/5xx, niepoprawny JSON):
  - zapytanie nowe: dopasowanie `LIKE` w bazie po title/description/keywords (każde słowo zapytania
    musi pasować), `source: "database-fallback"`, a gdy nic nie pasuje, 502;
  - `refresh=true` dla zapytania już zapisanego: wyniki z bazy z `source: "database-fallback"`;
  - dociąganie kolejnej strony: jeśli z bazy nie da się zwrócić nic dla tej strony, 502.
- `total` to liczba wyników możliwych do pobrania, `min(total_hits, 1000)`. Gdy NASA nie ma już
  więcej stron, jest to liczba wyników zapisanych w bazie.
- Równoległe pierwsze wyszukiwania tego samego zapytania (np. podwójne efekty w React StrictMode)
  nie kończą się błędem: konflikt unikalności powoduje jedno ponowienie, obsłużone już z bazy.

Strumień NDJSON: najpierw `meta`, potem po jednej linii `item` na zdjęcie (`index` liczony od 0
w obrębie strony), na końcu `done`. Każda linia to osobny chunk odpowiedzi. `meta` wychodzi zaraz po kroku
cache/NASA, a zdjęcia są czytane kursorem z bazy (`stream_scalars`) i serializowane dopiero tuż przed
wysłaniem swojej linii. Błąd po `meta` to linia `error` i koniec strumienia. Błędy walidacji (puste `q`,
`page_size` > 100) zwracają zwykłe 422 jeszcze przed otwarciem strumienia. Błąd w trakcie wyszukiwania
(np. NASA niedostępna i brak danych lokalnych) to HTTP 200 z jedną linią
`{"type":"error","detail":"..."}`. Endpoint przyjmuje też opcjonalne `refresh`.

### Zdjęcia

- `thumb_src` i `full_src` to ścieżki względne. Mają wartość `null`, gdy nie ma żadnego URL-a źródłowego.
  Dla wpisów `user` mają dodatkowy parametr `&v=<skrót URL-a źródłowego>`: po zmianie `image_url` /
  `thumb_url` adres się zmienia, więc przeglądarka (cache `max-age=86400`) i `LazyImage` pobierają nowy plik.
  Endpoint ignoruje `v`.
- URL-e, których httpx nie potrafi pobrać (np. host `xn--.example.com`), są odrzucane przy zapisie (422).
  Taki URL z danych NASA albo z przekierowania kończy się 404 / 502 z polem `detail` zamiast 500.
- `variant=thumb` korzysta z `thumb_url`, a gdy go brak (wpis użytkownika bez miniatury), z `image_url`.
  `variant=full` korzysta z `image_url` z fallbackiem na `thumb_url`. Dla wideo (APOD) `image_url` to adres
  filmu (np. osadzenie YouTube), a `full_src` serwuje miniaturę.
- `GET /api/images/{id}` dla zdjęcia NASA raz pobiera manifest `/asset/{nasa_id}` i wybiera
  `~large` → `~medium` → `~orig` (tylko jpg/png). Jeśli NASA nie odpowiada, zostaje URL wyprowadzony
  z miniatury, a próba powtarza się przy następnym żądaniu. Tę samą operację wykonuje `…/file?variant=full`.
  Nie zmienia ona `updated_at`.
- URL-e NASA są kodowane (spacje → `%20`), a `http://*.nasa.gov` zamieniany na `https://`.
- PUT to pełna aktualizacja: pominięte pola opcjonalne są czyszczone. PATCH zmienia tylko pola obecne
  w body. `image_url` i `thumb_url` są edytowalne wyłącznie dla wpisów `user`; dla wpisów NASA/APOD są
  ignorowane. Edycja wpisu NASA/APOD ustawia `is_modified = true`. Wpis `user` musi mieć `image_url`
  (inaczej 422).
- `GET /api/images?source=` (pusta wartość) oznacza wszystkie źródła, nieznane źródło daje 422.
  `q` filtruje `LIKE` po title/description (każde słowo musi pasować).

### Proxy bajtów (`/api/images/{id}/file`)

- Plik z cache jest czytany asynchronicznie w chunkach po 64 KiB (`X-Media-Cache: hit`).
- Bez cache backend otwiera strumień httpx i przekazuje klientowi chunki po 64 KiB, jednocześnie
  zapisując je do `MEDIA_CACHE_DIR/.tmp/*.part` (`X-Media-Cache: miss`). Plik trafia do cache
  (`os.replace`, atomowo) dopiero po pełnym pobraniu, przy zgodnym `Content-Length`. Przerwanie
  pobierania (błąd źródła albo rozłączenie klienta) usuwa plik tymczasowy. Osierocone pliki `.part`
  są usuwane przy starcie. Cache'owane są tylko odpowiedzi `image/*`.
- Allowlista SSRF obejmuje `*.nasa.gov`, `img.youtube.com`, `i.ytimg.com` i `i.vimeocdn.com`, tylko
  http/https, bez danych logowania w URL i tylko porty domyślne. Inny host dostaje `307` z `Location`
  na oryginalny URL. Przekierowania źródła są ponownie sprawdzane z allowlistą.
- Nagłówki: `Content-Type` ze źródła (gdy źródło poda typ ogólny, zgadywany z rozszerzenia),
  `Cache-Control: public, max-age=86400`, `Content-Length`, gdy jest znany. Brak URL-a daje 404,
  404/403/410 u źródła też 404, inne błędy źródła 502.

### APOD (`/api/apod?date=YYYY-MM-DD`)

- Cache-first po `nasa_id = apod-YYYY-MM-DD`. Brak w bazie: NASA z `thumbs=true`. Dla wideo
  `thumb_url = thumbnail_url`.
- Gdy NASA zwróci 400/404 dla bieżącej daty UTC, backend bierze dzień poprzedni (z bazy albo z NASA).
  Odpowiedź „dziś jeszcze nie ma” jest pamiętana przez 10 minut, żeby oszczędzać limit DEMO_KEY.
- Data z przyszłości, sprzed 1995-06-16 albo w złym formacie daje 422. Brak APOD dla daty z przeszłości
  daje 404. NASA niedostępna (także 429/5xx) daje 502, ale żądanie bez `date` zwraca wtedy najnowsze
  APOD zapisane w bazie, jeśli takie jest.

### Kolekcje

- `image_count` i `cover_src` (`thumb_src` najwcześniej dodanego zdjęcia) są liczone jednym zapytaniem.
  `images` w `CollectionDetail` są ułożone w kolejności dodania.
- `POST /items` jest idempotentne (201 również dla duplikatu). Nieistniejące zdjęcie albo kolekcja
  daje 404. `DELETE /items/{image_id}` dla zdjęcia spoza kolekcji daje 404.
- Usunięcie zdjęcia usuwa jego wiersze w `search_results` i `collection_items`. Usunięcie kolekcji
  usuwa tylko jej elementy, zdjęcia zostają. Kaskady działają też na poziomie bazy
  (`ON DELETE CASCADE` + `PRAGMA foreign_keys=ON`).
