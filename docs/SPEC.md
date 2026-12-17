# ScienceNet: specyfikacja i kontrakt API

Portal naukowy oparty na danych NASA. Backend: FastAPI. Frontend: Next.js (App Router) działający jako SPA.
Ten dokument jest kontraktem między backendem a frontendem. Zmiana kontraktu wymaga aktualizacji tego pliku.

## 1. Wymagania (z zadania)

| # | Wymaganie | Jak spełniamy |
|---|-----------|---------------|
| R1 | Pierwsze zapytanie idzie do darmowego API NASA | Wyszukiwarka korzysta z NASA Image and Video Library (`https://images-api.nasa.gov`, bez klucza), zdjęcie dnia z APOD (`https://api.nasa.gov/planetary/apod`, klucz `DEMO_KEY` lub własny) |
| R2 | Kolejne wyszukiwania zaczynają się od bazy; do NASA tylko gdy w bazie brak | Cache-first: znormalizowane zapytanie jest kluczem w tabeli `search_queries`. Trafienie = odpowiedź z bazy (`source: "database"`). Brak = NASA, zapis do bazy, odpowiedź (`source: "nasa"`). To samo dla APOD (klucz = data) |
| R3 | Pełny CRUD | `images` (Create/Read/Update/Delete, PUT i PATCH) oraz `collections` (CRUD + dodawanie/usuwanie zdjęć) |
| R4 | Zdjęcia ładują się strumieniowo, pojedynczo, asynchronicznie | (a) `GET /api/search/stream` zwraca wyniki jako NDJSON, element po elemencie; frontend renderuje każdy kafelek, gdy tylko przyjdzie. (b) Bajty zdjęć idą przez `GET /api/images/{id}/file` jako `StreamingResponse` (chunki, httpx stream). (c) Frontend ładuje obrazki przez kolejkę z limitem równoległości (domyślnie 4), każdy osobno, z płynnym pojawieniem się |
| R5 | Lazy loading | IntersectionObserver dla obrazków (ładowanie dopiero w pobliżu viewportu), infinite scroll (sentinel), `next/dynamic` / `React.lazy` + `Suspense` dla formularzy i panelu APOD na ekranie startowym. Szczegóły zdjęcia mają własną trasę, więc ich kod też nie obciąża ekranu startowego |
| R6 | SPA | Jeden layout-powłoka po stronie klienta, nawigacja `next/link` / `router.push` bez przeładowań, stan wyszukiwania w URL (`?q=`): pierwsze wyszukiwanie przez `router.push`, kolejne przez `router.replace`, dane pobierane z API w przeglądarce (TanStack Query) |
| R7 | FastAPI + Next | `backend/` i `frontend/` w jednym repo |

## 2. Struktura repo

```
backend/     FastAPI, SQLAlchemy 2 (async) + aiosqlite, httpx, pytest
frontend/    Next.js (App Router, TypeScript, Tailwind), TanStack Query
docs/        SPEC.md, architecture.drawio, erd.drawio, search-flow.bpmn, backlog.csv
README.md    jak uruchomić całość
```

Porty: backend `http://localhost:8000`, frontend `http://localhost:3000`.
Frontend woła backend bezpośrednio pod `NEXT_PUBLIC_API_URL` (domyślnie `http://localhost:8000`), backend ma CORS dla `http://localhost:3000`.

## 3. Konfiguracja backendu (zmienne środowiskowe, `backend/.env.example`)

| Zmienna | Domyślnie |
|---------|-----------|
| `DATABASE_URL` | `sqlite+aiosqlite:///./sciencenet.db` |
| `NASA_API_KEY` | `DEMO_KEY` |
| `NASA_IMAGES_BASE_URL` | `https://images-api.nasa.gov` |
| `NASA_APOD_URL` | `https://api.nasa.gov/planetary/apod` |
| `CORS_ORIGINS` | `http://localhost:3000` |
| `MEDIA_CACHE_DIR` | `./media_cache` (dyskowy cache pobranych bajtów zdjęć) |
| `TRANSLATION_MODEL_DIR` | `./models/opus-mt-en-pl` (model tłumaczenia EN→PL) |
| `HTTP_TIMEOUT_SECONDS` | `20` |

Uruchomienie: `cd backend && python -m venv .venv && .venv/Scripts/pip install -r requirements.txt && .venv/Scripts/uvicorn app.main:app --reload --port 8000` (Windows; na Linux/macOS `.venv/bin/`).
Model tłumaczenia instaluje się raz: `.venv/Scripts/python -m app.download_model`. Bez niego działa wszystko poza tłumaczeniem.
Tabele tworzone przy starcie (`create_all` w lifespan). Testy: `.venv/Scripts/python -m pytest`.

## 4. Model danych

**images**
- `id` int PK
- `nasa_id` str, unikalny, nullable (null dla wpisów użytkownika; dla APOD `apod-YYYY-MM-DD`)
- `source` enum: `nasa_images` | `apod` | `user`
- `title` str (wymagany, 1..300)
- `description` text, nullable
- `center` str, nullable (np. `JPL`, `GSFC`)
- `photographer` str, nullable
- `date_created` datetime, nullable
- `keywords` lista str (JSON)
- `media_type` str: `image` | `video` (APOD bywa wideo)
- `thumb_url` str, nullable (oryginalny URL miniatury u NASA)
- `image_url` str, nullable (oryginalny URL dużego zdjęcia)
- `is_modified` bool (true, gdy użytkownik edytował wpis pochodzący z NASA; odświeżenie z NASA nie nadpisuje takich pól)
- `created_at`, `updated_at`

**image_translations**: `image_id` (PK i FK do `images`, usuwane razem ze zdjęciem), `source_hash` (skrót oryginalnego opisu i wersji tłumaczenia), `description` (tłumaczenie na polski), `created_at`.

**search_queries**
- `id`, `query` (znormalizowany: lowercase, trim, zwinięte spacje; unikalny), `media_type` (`image`)
- `total_hits` int (łączna liczba wyników wg NASA)
- `nasa_pages_fetched` int (ile stron po 100 pobrano z NASA)
- `created_at`, `last_fetched_at`

**search_results** (asocjacja): `query_id`, `image_id`, `position` int; PK (`query_id`, `image_id`).
Usunięcie zdjęcia usuwa jego wiersze asocjacji.

**collections**: `id`, `name` (1..120, wymagany), `description` nullable, `created_at`, `updated_at`.
**collection_items**: `collection_id`, `image_id`, `added_at`; PK złożony. Kaskadowe usuwanie z obu stron.

## 5. Logika cache-first (R1, R2)

`search(q, page, page_size)`:
1. `qn = normalize(q)`; pusty → 422.
2. Szukaj `search_queries.query == qn`.
3. **Trafienie**: weź wyniki z bazy według `position`. Jeśli strona wychodzi poza pobrane wyniki, a NASA ma ich więcej (`nasa_pages_fetched * 100 < total_hits`, max 10 stron), dociągnij **kolejną** stronę z NASA, dopisz do bazy, zwiększ licznik. Odpowiedź `source: "database"` (lub `"database+nasa"`, gdy coś dociągnięto).
4. **Brak**: pobierz stronę 1 z NASA (`/search?q=...&media_type=image&page=1`, 100 wyników), upsert do `images` po `nasa_id` (nie nadpisuj pól, gdy `is_modified`), zapisz `search_queries` + `search_results`. Odpowiedź `source: "nasa"`.
5. NASA niedostępna lub błąd: jeśli w bazie są obrazki pasujące `LIKE` po title/description/keywords, zwróć je z `source: "database-fallback"`; w przeciwnym razie 502 z czytelnym komunikatem.
6. Parametr `refresh=true` wymusza ponowne pobranie strony 1 z NASA.

Mapowanie NASA Image Library: `collection.items[]` → `data[0]` (`nasa_id`, `title`, `description`, `center`, `photographer`, `date_created`, `keywords`, `media_type`), `links[]` z `rel == "preview"` → `thumb_url`. `image_url` wyznaczany ze wzorca URL miniatury (`~thumb.jpg` → `~medium.jpg`) i weryfikowany leniwie: przy pierwszym `GET /api/images/{id}` dla elementu NASA bez potwierdzonego dużego URL backend pobiera manifest `GET {NASA_IMAGES_BASE_URL}/asset/{nasa_id}`, wybiera `~large` / `~medium` / `~orig` (w tej kolejności, tylko jpg/png) i zapisuje. URL-e NASA mogą zawierać spacje: koduj je.

APOD `get_apod(date)`: najpierw `images.nasa_id == "apod-<date>"`; brak → NASA APOD (`api_key`, `date`, `thumbs=true`), zapis z `source: "apod"`. Dla wideo `thumb_url = thumbnail_url`. Jeśli dzisiejszego APOD jeszcze nie ma (NASA zwraca 400/404 dla bieżącej daty w UTC), cofnij się o jeden dzień.

### Tłumaczenie opisów (EN→PL)

Lokalny model OPUS-MT `eng-pol` (Uniwersytet Helsiński, CC BY 4.0) działa na CPU przez CTranslate2; żaden tekst nie opuszcza komputera.

1. Opis jest tłumaczony przy pierwszym `GET /api/images/{id}/translation` i zapisywany w `image_translations`. Następne żądania czytają go z bazy.
2. Gdy NASA zmieni opis (albo zmieni się wersja tłumaczenia), `source_hash` przestaje pasować i tekst jest tłumaczony od nowa.
3. Pole `images.description` nigdy się nie zmienia. Tłumaczone są tylko nieedytowane wpisy NASA i APOD, bo tylko o nich wiadomo, że są po angielsku.
4. Po angielsku zostają: tytuły i słowa kluczowe, adresy WWW i e-mail oraz linie będące samym hasłem (do 12 słów, bez `.`, `!`, `?`), bo model myli się na nich zbyt często. HTML jest usuwany.

## 6. API (prefiks `/api`)

Wszystkie błędy: `{"detail": "<komunikat>"}` (standard FastAPI). Daty w ISO 8601.

### Schematy

`Image`:
```json
{
  "id": 1, "nasa_id": "PIA12345", "source": "nasa_images",
  "title": "...", "description": "...", "center": "JPL", "photographer": null,
  "date_created": "2015-07-14T00:00:00Z", "keywords": ["Pluto"], "media_type": "image",
  "thumb_url": "https://images-assets.nasa.gov/...~thumb.jpg",
  "image_url": "https://images-assets.nasa.gov/...~medium.jpg",
  "thumb_src": "/api/images/1/file?variant=thumb",
  "full_src": "/api/images/1/file?variant=full",
  "is_modified": false, "created_at": "...", "updated_at": "..."
}
```
`thumb_src` / `full_src` to ścieżki względne do backendu; frontend dokleja `NEXT_PUBLIC_API_URL` i traktuje je jako nieprzezroczyste. Dla wpisów `user` (tylko one mają edytowalne URL-e) ścieżka ma dodatkowy parametr `&v=<12 znaków sha256 URL-a źródłowego>`, żeby zmiana `image_url` / `thumb_url` dawała nowy adres (cache przeglądarki, `max-age=86400`); endpoint `/file` ignoruje `v`.

`Page<T>`: `{"items": [T], "total": 120, "page": 1, "page_size": 24, "has_more": true}`

`SearchResponse`: `Page<Image>` + `{"query": "pluto", "source": "nasa" | "database" | "database+nasa" | "database-fallback"}`

`Collection`: `{"id", "name", "description", "image_count", "cover_src" (thumb_src pierwszego zdjęcia lub null), "created_at", "updated_at"}`
`CollectionDetail`: `Collection` + `{"images": [Image]}`

### Endpointy

| Metoda | Ścieżka | Opis |
|--------|---------|------|
| GET | `/api/health` | `{"status": "ok"}` |
| GET | `/api/search?q=&page=1&page_size=24&refresh=false` | `SearchResponse`, `page_size` 1..100 |
| GET | `/api/search/stream?q=&page=1&page_size=24` | NDJSON (`application/x-ndjson`), patrz niżej |
| GET | `/api/apod?date=YYYY-MM-DD` | `Image` (domyślnie dziś, cache-first) |
| GET | `/api/images?page=1&page_size=24&source=&q=` | `Page<Image>`, lista z bazy (`q` = LIKE po title/description, bez względu na wielkość liter, także polskich), sortowanie `updated_at desc` |
| GET | `/api/images/{id}` | `Image` (leniwie rozwiązuje duży URL dla NASA) |
| GET | `/api/images/{id}/translation` | `{"description": "..."}`: opis po polsku, `null` gdy zdjęcie nie ma opisu. Pierwsze wywołanie może trwać kilka sekund. 422 dla wpisów `user` i edytowanych, 503 gdy model nie jest zainstalowany |
| POST | `/api/images` | tworzy wpis `source: "user"`; body: `title` (wym.), `image_url` (wym., http/https), `thumb_url`, `description`, `keywords`, `center`, `photographer`, `date_created`. 201 + `Image` |
| PUT | `/api/images/{id}` | pełna aktualizacja pól edytowalnych (`title`, `description`, `keywords`, `center`, `photographer`, `date_created`, a dla `user` także `image_url`, `thumb_url`); ustawia `is_modified` dla wpisów NASA |
| PATCH | `/api/images/{id}` | częściowa aktualizacja tych samych pól |
| DELETE | `/api/images/{id}` | 204 |
| GET | `/api/images/{id}/file?variant=thumb\|full` | strumień bajtów zdjęcia, patrz niżej |
| GET | `/api/collections` | `[Collection]` |
| POST | `/api/collections` | body `{name, description?}` → 201 `Collection` |
| GET | `/api/collections/{id}` | `CollectionDetail` |
| PUT | `/api/collections/{id}` | body `{name, description?}` → `Collection` |
| DELETE | `/api/collections/{id}` | 204 |
| POST | `/api/collections/{id}/items` | body `{image_id}` → 201 `CollectionDetail` (idempotentne: duplikat nie jest błędem) |
| DELETE | `/api/collections/{id}/items/{image_id}` | 204 |

404 dla nieistniejących zasobów, 422 dla błędów walidacji.

### Strumień wyników `GET /api/search/stream`

Ta sama logika cache-first co `/api/search`, ale odpowiedź to `StreamingResponse` w formacie NDJSON (jedna linia JSON = jedno zdarzenie), flush po każdej linii:
```
{"type":"meta","query":"pluto","source":"nasa","total":120,"page":1,"page_size":24,"has_more":true}
{"type":"item","index":0,"item":{...Image...}}
{"type":"item","index":1,"item":{...Image...}}
...
{"type":"done","count":24}
```
Błąd w trakcie: `{"type":"error","detail":"..."}` i koniec strumienia. Nagłówki: `Cache-Control: no-cache`, `X-Accel-Buffering: no`.

### Strumień bajtów `GET /api/images/{id}/file`

- `variant=thumb` używa `thumb_url`, `variant=full` używa `image_url` (fallback na `thumb_url`).
- Jeśli plik jest w `MEDIA_CACHE_DIR` → `StreamingResponse` z dysku (chunki 64 KiB, async).
- W przeciwnym razie backend otwiera `httpx` stream do źródła i przekazuje chunki klientowi, jednocześnie zapisując do pliku tymczasowego; po pełnym pobraniu przenosi go do cache (atomowo). Przerwane pobranie nie zostawia uszkodzonego pliku w cache.
- Ochrona przed SSRF: proxy tylko dla hostów z allowlisty (`*.nasa.gov`, `img.youtube.com`, `i.ytimg.com`, `i.vimeocdn.com`) i tylko schematy http/https. Dla innych hostów (wpisy użytkownika) odpowiedź `307` z `Location` na oryginalny URL.
- Nagłówki: poprawny `Content-Type`, `Cache-Control: public, max-age=86400`. Brak URL → 404.

## 7. Frontend

- Next.js z `create-next-app` (App Router, TS, Tailwind, ESLint, `src/`), TanStack Query do danych i mutacji.
- Język interfejsu: **polski**. Kod i nazwy: angielskie.
- Wygląd i zachowanie widoków („Stół świetlny”) opisuje [DESIGN.md](DESIGN.md). Ta sekcja określa, co frontend musi mieć.
- Wszystkie widoki to komponenty klienckie w powłoce SPA; nawigacja bez przeładowań.
- Trasy:
  - `/`: ekran startowy z wyszukiwarką i zdjęciem dnia (APOD, dodatek: jego brak niczego nie psuje), a po podaniu frazy stół z wynikami ze strumienia (`/api/search/stream`). Źródło wyników (NASA / baza danych) opisane słowami. Kolejne strony wczytują się przy końcu wyników, a w układach innych niż trafność i w widoku całego stołu przyciskiem. Te same wyniki są dostępne jako lista.
  - `/image/[id]`: szczegóły, duże zdjęcie przez `full_src`, opis po polsku z przełącznikiem na oryginał, edycja (PATCH), usuwanie (z potwierdzeniem w UI, nie `window.confirm`; potem powrót do listy, z której otwarto zdjęcie), dodawanie do kolekcji, poprzednie i następne zdjęcie.
  - `/library`: wszystko, co jest w bazie (`/api/images`), filtr po źródle i tekście, przycisk „Dodaj zdjęcie” (POST), zaznaczanie wielu zdjęć, dodawanie ich do kolekcji i usuwanie.
  - `/collections` i `/collections/[id]`: CRUD kolekcji, usuwanie zdjęć z kolekcji, pokaz slajdów.
- Adres: fraza jest w `?q=`, filtry biblioteki w `?q=&source=`. Pierwsze wyszukiwanie z ekranu startowego idzie przez `router.push`, żeby „Wstecz” wracało na ekran startowy. Każda następna zmiana frazy to `router.replace`.
- Obrazki: komponent `LazyImage` (IntersectionObserver z `rootMargin` ~200px, kolejka ładowania z limitem równoległości 4, placeholder, pojawienie się po `decode()`, obsługa błędu). Na stole zamiast obserwatora decyduje kamera: w DOM są tylko slajdy w pobliżu ekranu. Miniatury potrzebne tylko do układu według koloru czekają w tej samej kolejce za widocznymi.
- Strumień: `fetch` + `ReadableStream` reader + parsowanie NDJSON linia po linii, `AbortController` przy zmianie zapytania.
- Stany: ładowanie, pusto, błąd (komunikat z `detail`), brak połączenia z backendem.
- Plik `frontend/.env.example` z `NEXT_PUBLIC_API_URL=http://localhost:8000`.
