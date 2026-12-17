# ScienceNet

ScienceNet to portal naukowy do przeglądania zdjęć NASA. Wyszukujesz zdjęcia w NASA Image and Video Library, a wyniki lądują jak slajdy na podświetlanym stole: możesz je przesuwać, przybliżać i układać według roku, koloru albo ośrodka. Na stronie głównej widzisz zdjęcie dnia (APOD), a zdjęcia możesz zapisywać, edytować i układać w kolekcje. Każde wyszukiwanie trafia do NASA tylko raz. Kolejne zapytania o tę samą frazę obsługuje lokalna baza (cache-first). Wyniki przychodzą strumieniowo, slajd po slajdzie, a obrazki ładują się leniwie, pojedynczo i asynchronicznie.

- **Backend:** FastAPI, SQLAlchemy 2 (async) + aiosqlite (SQLite), httpx, pytest
- **Frontend:** Next.js (App Router, TypeScript, Tailwind) jako SPA, TanStack Query
- **Interfejs:** po polsku; kod i identyfikatory po angielsku

Kontrakt między backendem a frontendem (endpointy, kształty JSON, format strumienia, reguły cache-first, zmienne środowiskowe) opisuje **[docs/SPEC.md](docs/SPEC.md)**. Ten plik jest wiążący. Każda zmiana kontraktu zaczyna się od jego aktualizacji. Wygląd i zachowanie interfejsu opisuje [docs/DESIGN.md](docs/DESIGN.md).

---

## Wymagania i ich realizacja

| # | Wymaganie | Jak je spełniamy | SPEC |
|---|-----------|------------------|------|
| R1 | Pierwsze zapytanie idzie do darmowego API NASA | Wyszukiwarka korzysta z NASA Image and Video Library (`images-api.nasa.gov`, bez klucza), zdjęcie dnia pochodzi z APOD (`api.nasa.gov/planetary/apod`) | §1, §5 |
| R2 | Kolejne wyszukiwania startują z bazy, do NASA idą tylko przy braku danych | Znormalizowana fraza jest kluczem w `search_queries`. Trafienie zwraca `source: "database"`, brak zwraca `source: "nasa"` (po zapisie do bazy). APOD jest cache'owany po dacie | §5 |
| R3 | Pełny CRUD | `images`: GET/POST/PUT/PATCH/DELETE. `collections`: pełny CRUD oraz dodawanie i usuwanie zdjęć | §6 |
| R4 | Zdjęcia ładują się strumieniowo, pojedynczo i asynchronicznie | NDJSON z `/api/search/stream` (wynik po wyniku), bajty zdjęć przez `StreamingResponse` z cache dyskowym, kolejka ładowania obrazków (max 4 równolegle) | §6, §7 |
| R5 | Lazy loading | IntersectionObserver dla obrazków, kolejne strony wyników przy końcu stołu lub listy, `next/dynamic` dla cięższych komponentów | §1, §7 |
| R6 | SPA | Jedna powłoka po stronie klienta, nawigacja `next/link` / `router.push` bez przeładowań, fraza w URL (`?q=`), dane pobierane z API w przeglądarce (TanStack Query) | §1, §7 |
| R7 | FastAPI + Next.js | `backend/` i `frontend/` w jednym repozytorium | §2 |

---

## Architektura

```
Przeglądarka ──HTTP :3000──► Next.js SPA (powłoka + strony, TanStack Query,
                             czytnik strumienia NDJSON, LazyImage z kolejką)
                                   │  REST JSON · NDJSON · bajty zdjęć
                                   │  (NEXT_PUBLIC_API_URL, CORS)
                                   ▼
                      FastAPI :8000  (routery /api → serwisy)
              ┌───────────────┬──────────────────┬──────────────────────┐
              │ SearchService │ ApodService      │ MediaProxy           │
              │ (cache-first) │ (cache-first)    │ (stream + cache)     │
              └──────┬────────┴────────┬─────────┴───────┬──────────────┘
          SQLAlchemy │ async     httpx │           pliki │ httpx stream
                     ▼                 ▼                 ▼
          SQLite (sciencenet.db)   NASA Image Library   media_cache/ na dysku
                                   NASA APOD            hosty zdjęć (*.nasa.gov, ...)
```

Pełny diagram ze wszystkimi strzałkami i endpointami: [docs/architecture.drawio](docs/architecture.drawio). Model danych: [docs/erd.drawio](docs/erd.drawio). Proces wyszukiwania: [docs/search-flow.bpmn](docs/search-flow.bpmn).

**Cache-first (SPEC §5).** Fraza jest normalizowana (małe litery, przycięcie, zwinięte spacje). Gdy jest w `search_queries`, wyniki pochodzą z bazy. Jeśli żądana strona wychodzi poza pobrane wyniki, a NASA ma ich więcej, backend dociąga kolejną stronę (`source: "database+nasa"`, maksymalnie 10 stron po 100). Gdy frazy nie ma w bazie, backend pobiera stronę 1 z NASA, zapisuje obrazy (bez nadpisywania pól edytowanych przez użytkownika, `is_modified`) i powiązania wyników. Jeśli NASA nie działa, backend zwraca lokalne dopasowania `LIKE` (`source: "database-fallback"`), a gdy ich nie ma, odpowiada 502.

**Strumień wyników.** `GET /api/search/stream` zwraca NDJSON (`application/x-ndjson`), jedną linię na zdarzenie:

```
{"type":"meta","query":"pluto","source":"nasa","total":120,"page":1,"page_size":24,"has_more":true}
{"type":"item","index":0,"item":{...Image...}}
{"type":"done","count":24}
```

Frontend czyta strumień przez `fetch` + `ReadableStream` i kładzie slajd na stole natychmiast po przyjściu linii. Bajty zdjęć idą przez `GET /api/images/{id}/file?variant=thumb|full` (proxy z cache dyskowym i allowlistą hostów; obce hosty dostają `307`).

---

## Wymagania wstępne

- Python **3.12** (komenda `python` na Windows, `python3` na Linux/macOS)
- Node.js **22** i npm **10**
- Dostęp do internetu przy pierwszych zapytaniach do NASA (testy automatyczne go nie potrzebują)

Backend nasłuchuje na `http://localhost:8000`, frontend na `http://localhost:3000`. Uruchom oba w osobnych terminalach.

## Uruchomienie: backend

### Windows (PowerShell)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
.venv\Scripts\python -m app.download_model      # raz: model tłumaczenia EN-PL (ok. 290 MB)
copy .env.example .env      # opcjonalnie: własny NASA_API_KEY i inne ustawienia
.venv\Scripts\uvicorn app.main:app --reload --port 8000
```

W Git Bash użyj ukośników: `.venv/Scripts/pip ...`, `.venv/Scripts/uvicorn ...`, `cp .env.example .env`.
Windows PowerShell 5.1 nie obsługuje `&&`, więc wpisuj komendy w osobnych liniach albo łącz je średnikiem `;`.

### Linux / macOS

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python -m app.download_model       # raz: model tłumaczenia EN-PL (ok. 290 MB)
cp .env.example .env        # opcjonalnie
.venv/bin/uvicorn app.main:app --reload --port 8000
```

Sprawdzenie: `http://localhost:8000/api/health` powinno zwrócić `{"status": "ok"}`. FastAPI domyślnie udostępnia też interaktywną dokumentację pod `http://localhost:8000/docs`.
Tabele SQLite (`sciencenet.db`) powstają automatycznie przy starcie. Pobrane zdjęcia trafiają do `media_cache/`. Oba katalogi są w `.gitignore`.

## Uruchomienie: frontend

### Windows (PowerShell)

```powershell
cd frontend
npm install
copy .env.example .env.local
npm run dev
```

### Linux / macOS

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Aplikacja działa pod `http://localhost:3000`. Wersja produkcyjna: `npm run build`, potem `npm run start`.
Zmienne `NEXT_PUBLIC_*` są wstrzykiwane podczas budowania, więc po zmianie `.env.local` zrestartuj `npm run dev` (albo zbuduj aplikację ponownie).

---

## Zmienne środowiskowe

### Backend (`backend/.env`, wzór w `backend/.env.example`)

| Zmienna | Domyślnie | Opis |
|---------|-----------|------|
| `DATABASE_URL` | `sqlite+aiosqlite:///./sciencenet.db` | Adres bazy (SQLAlchemy async) |
| `NASA_API_KEY` | `DEMO_KEY` | Klucz do APOD (patrz niżej) |
| `NASA_IMAGES_BASE_URL` | `https://images-api.nasa.gov` | NASA Image and Video Library |
| `NASA_APOD_URL` | `https://api.nasa.gov/planetary/apod` | Astronomy Picture of the Day |
| `CORS_ORIGINS` | `http://localhost:3000` | Dozwolone originy frontendu |
| `MEDIA_CACHE_DIR` | `./media_cache` | Dyskowy cache pobranych bajtów zdjęć |
| `TRANSLATION_MODEL_DIR` | `./models/opus-mt-en-pl` | Katalog modelu tłumaczenia |
| `HTTP_TIMEOUT_SECONDS` | `20` | Timeout żądań do NASA |

### Frontend (`frontend/.env.local`, wzór w `frontend/.env.example`)

| Zmienna | Domyślnie | Opis |
|---------|-----------|------|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Adres backendu. Frontend dokleja go do ścieżek `thumb_src` / `full_src` |

## Tłumaczenie opisów na polski

Opisy z NASA i APOD są tłumaczone lokalnie, na procesorze, bez klucza i bez wysyłania tekstu na zewnątrz. Dzieje się to przy pierwszym otwarciu zdjęcia (zwykle 1–4 s), a wynik zostaje w bazie. W widoku zdjęcia można przełączyć się na oryginał. Tytuły zostają po angielsku. To tłumaczenie maszynowe: nazwy własne i terminy bywają przełożone źle, a czasem wypada fragment zdania.

Model instaluje `python -m app.download_model` (uruchom w `backend/`): pobiera ok. 290 MB, sprawdza sumę SHA-256 i zapisuje ok. 85 MB w `backend/models/`. Bez modelu aplikacja działa, tylko opisy zostają po angielsku.

Model: [OPUS-MT eng-pol](https://github.com/Helsinki-NLP/Tatoeba-Challenge) (`opus+bt-2021-04-14`), Language Technology Research Group, Uniwersytet Helsiński, licencja [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), przekonwertowany do formatu CTranslate2.

## Klucz NASA API

- **NASA Image and Video Library** (`images-api.nasa.gov`), czyli wyszukiwarka, nie wymaga klucza.
- **APOD** (`api.nasa.gov/planetary/apod`) wymaga parametru `api_key`. Domyślny `DEMO_KEY` służy tylko do prób. NASA ogranicza go do ok. **30 żądań na godzinę i 50 dziennie na adres IP**. Po przekroczeniu limitu API odpowiada `429`.
- Darmowy własny klucz dostaniesz od ręki na **https://api.nasa.gov** (formularz „Generate API Key”: imię i e-mail). Standardowy limit takiego klucza to ok. 1000 żądań na godzinę. Wpisz go w `backend/.env` jako `NASA_API_KEY=...` i zrestartuj backend.
- Dzięki cache-first każdy dzień APOD i każda fraza trafiają do NASA tylko raz, więc nawet `DEMO_KEY` wystarcza zwykle do lokalnej pracy.

---

## Testy

Backend (pytest; NASA jest mockowana, więc testy nie korzystają z sieci):

```powershell
cd backend
.venv\Scripts\python -m pytest          # Windows (PowerShell)
```

```bash
cd backend
.venv/bin/python -m pytest              # Linux / macOS
```

Frontend (testy jednostkowe logiki: strumień, kolejka ładowania, układy stołu, formularze; lint, kontrola typów, kompilacja produkcyjna):

```bash
cd frontend
npm test
npm run lint
npx tsc --noEmit
npm run build
```

Walidacja dokumentów w `docs/` (parsowanie XML i CSV, bez dodatkowych pakietów):

```bash
python -c "import xml.etree.ElementTree as ET; [ET.parse('docs/' + f) for f in ('architecture.drawio', 'erd.drawio', 'search-flow.bpmn')]; print('XML OK')"
python -c "import csv; rows = list(csv.reader(open('docs/backlog.csv', encoding='utf-8', newline=''))); assert all(len(r) == 8 for r in rows); print(len(rows) - 1, 'issues OK')"
```

---

## API w skrócie

Wszystkie ścieżki mają prefiks `/api`. Błędy mają postać `{"detail": "..."}` (404 dla brakujących zasobów, 422 dla walidacji). Pełne schematy znajdziesz w [SPEC §6](docs/SPEC.md).

| Metoda | Ścieżka | Opis |
|--------|---------|------|
| GET | `/api/health` | `{"status": "ok"}` |
| GET | `/api/search?q=&page=&page_size=&refresh=` | Wyniki wyszukiwania (cache-first), `SearchResponse` |
| GET | `/api/search/stream?q=&page=&page_size=` | Te same wyniki jako strumień NDJSON |
| GET | `/api/apod?date=YYYY-MM-DD` | Zdjęcie dnia (domyślnie dziś, cache-first) |
| GET / POST | `/api/images` | Lista z bazy (`source`, `q`) / dodanie własnego zdjęcia |
| GET / PUT / PATCH / DELETE | `/api/images/{id}` | Szczegóły / edycja / usunięcie |
| GET | `/api/images/{id}/translation` | Opis zdjęcia po polsku (tłumaczenie maszynowe) |
| GET | `/api/images/{id}/file?variant=thumb\|full` | Strumień bajtów zdjęcia |
| GET / POST | `/api/collections` | Lista / utworzenie kolekcji |
| GET / PUT / DELETE | `/api/collections/{id}` | Szczegóły / edycja / usunięcie kolekcji |
| POST | `/api/collections/{id}/items` | Dodanie zdjęcia do kolekcji (idempotentne) |
| DELETE | `/api/collections/{id}/items/{image_id}` | Usunięcie zdjęcia z kolekcji |

---

## Struktura projektu

```
.
├── backend/                 FastAPI
│   ├── app/
│   │   ├── main.py          aplikacja, CORS, lifespan (create_all)
│   │   ├── config.py        ustawienia ze zmiennych środowiskowych
│   │   ├── models.py        modele SQLAlchemy
│   │   ├── schemas.py       schematy Pydantic (kontrakt JSON)
│   │   ├── download_model.py  instalacja modelu tłumaczenia
│   │   ├── routers/         endpointy /api/...
│   │   └── services/        logika: wyszukiwanie cache-first, APOD, proxy mediów, klient NASA, tłumaczenie
│   ├── tests/               pytest (NASA mockowana)
│   ├── requirements.txt
│   └── .env.example
├── frontend/                Next.js (App Router) jako SPA
│   ├── src/app/             trasy: /, /image/[id], /library, /collections, /collections/[id]
│   ├── src/features/        widoki: stół, projekcja, biblioteka, kolekcje
│   ├── src/components/      wspólne elementy: slajd, dialogi, pola, nagłówek strony
│   ├── src/lib/             klient API, czytnik NDJSON, kolejka ładowania obrazków, stan wspólny dla widoków
│   ├── package.json
│   └── .env.example
├── docs/                    specyfikacja, diagramy, backlog
├── README.md
└── .gitignore
```

## Dokumentacja i narzędzia

| Plik | Zawartość | Czym otworzyć |
|------|-----------|---------------|
| [docs/SPEC.md](docs/SPEC.md) | Kontrakt API, model danych, reguły cache-first | Dowolny podgląd Markdown |
| [docs/DESIGN.md](docs/DESIGN.md) | Wygląd i zachowanie interfejsu: pomysł, kolory, typografia, widoki, dostępność | Dowolny podgląd Markdown |
| [docs/architecture.drawio](docs/architecture.drawio) | Architektura: przeglądarka → Next.js SPA → FastAPI → SQLite / media_cache → NASA, strzałki opisane endpointami | **draw.io / diagrams.net**: app.diagrams.net → *File → Open from → Device*, draw.io Desktop albo rozszerzenie VS Code „Draw.io Integration” |
| [docs/erd.drawio](docs/erd.drawio) | ERD: `images`, `image_translations`, `search_queries`, `search_results`, `collections`, `collection_items` z kolumnami, PK/FK i licznościami | **draw.io / diagrams.net** (jak wyżej) |
| [docs/search-flow.bpmn](docs/search-flow.bpmn) | BPMN 2.0: wyszukiwanie cache-first (tory Użytkownik / System ScienceNet, uczestnik NASA, fallback, strumieniowanie) | **Bizagi Modeler** (*Plik → Importuj → BPMN*), **bpmn.io** (demo.bpmn.io, przeciągnij plik), Camunda Modeler |
| [docs/backlog.csv](docs/backlog.csv) | Backlog: 7 epików i historyjki/zadania z kryteriami akceptacji | **Jira** (import CSV), **Asana** (import CSV) |

**Import backlogu do Jira.** Administrator otwiera *Ustawienia → System → External System Import → CSV* (albo *Import issues from CSV* w projekcie). Kodowanie: UTF-8. Mapowanie kolumn: `Summary` → Summary, `Issue Type` → Issue Type, `Description` → Description, `Priority` → Priority, `Labels` → Labels (etykiety rozdzielone spacją), `Epic Name` → Epic Name, `Epic Link` → Epic Link, `Story Points` → Story Points. Epiki są w pliku przed historyjkami, a `Epic Link` wskazuje `Epic Name` epika. W nowszych projektach Jira Cloud pole Epic Link zastąpiono polem *Parent*. Tam powiąż historyjki z epikami przez *Parent*.

**Import do Asany.** Asana też przyjmuje CSV: *Nowy projekt → Importuj arkusz kalkulacyjny (CSV)*. Proponowane mapowanie: `Summary` → nazwa zadania, `Description` → opis, `Epic Link` → sekcja (grupuje zadania według epiku), `Labels` → tagi, a `Priority` i `Story Points` → pola niestandardowe.

**Miro.** Diagramy draw.io można zaimportować do Miro (import plików diagrams.net/draw.io). Zawsze działa też eksport z draw.io do PNG lub SVG (*File → Export as*) i wstawienie obrazu na tablicę.

---

## Rozwiązywanie problemów

- **Błąd CORS w konsoli przeglądarki:** frontend musi działać pod originem z `CORS_ORIGINS` (domyślnie `http://localhost:3000`), a `NEXT_PUBLIC_API_URL` musi wskazywać działający backend.
- **Opisy zostają po angielsku:** zainstaluj model: `python -m app.download_model` w katalogu `backend` (z aktywnym `.venv`). Restart backendu nie jest potrzebny.
- **APOD zwraca błąd 429 / limit:** wyczerpany limit `DEMO_KEY`. Ustaw własny `NASA_API_KEY`.
- **„Brak połączenia z backendem” w UI:** sprawdź, czy uvicorn działa na porcie 8000 (`/api/health`).
- **Wyniki zawsze z NASA, nigdy z bazy:** upewnij się, że `DATABASE_URL` wskazuje stały plik i nie usuwasz `sciencenet.db` między uruchomieniami.
- **Port zajęty:** zmień port uvicorna (`--port`) lub Next.js (`npm run dev -- -p 3001`), a potem dopasuj `NEXT_PUBLIC_API_URL` i `CORS_ORIGINS`.
