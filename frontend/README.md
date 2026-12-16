# ScienceNet: frontend

Next.js (App Router, TypeScript, Tailwind CSS 4) działający jako SPA, z TanStack Query do danych.
Kontrakt z backendem opisuje [`docs/SPEC.md`](../docs/SPEC.md) (sekcje 6 i 7).

## Uruchomienie

Aplikacja wymaga Node.js 20.9+, a `npm test` Node.js 22.18+ (testy w TypeScripcie uruchamiane bez kompilacji).
Sprawdzone na Node 22.23. Backend powinien działać pod `http://localhost:8000`.

```bash
cd frontend
npm install
cp .env.example .env.local   # opcjonalnie; domyślnie http://localhost:8000
npm run dev                  # http://localhost:3000
```

Produkcyjnie: `npm run build && npm start`. `NEXT_PUBLIC_API_URL` jest wkompilowywany w czasie
budowania, więc po zmianie adresu backendu trzeba przebudować aplikację. Backend musi mieć
w `CORS_ORIGINS` adres frontendu (domyślnie `http://localhost:3000`).

| Skrypt | Co robi |
|--------|---------|
| `npm run dev` | serwer deweloperski (Turbopack) na porcie 3000 |
| `npm run build` / `npm start` | build produkcyjny i serwer |
| `npm run lint` | ESLint (`eslint-config-next`, reguły React Compiler) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | testy jednostkowe (wbudowany runner Node, bez zależności): parser NDJSON i kolejka ładowania obrazków |

## Widoki

| Trasa | Zawartość |
|-------|-----------|
| `/` | zdjęcie dnia (APOD, ładowane leniwie), wyszukiwarka (`?q=` przez `router.replace`), siatka wyników ze strumienia NDJSON, znacznik źródła (NASA / baza danych), infinite scroll |
| `/image/[id]` | duże zdjęcie (`full_src`), metadane, edycja (PATCH), usuwanie z potwierdzeniem w oknie dialogowym, dodawanie do kolekcji |
| `/library` | wszystko z bazy (`GET /api/images`), filtr źródła i tekstu, stronicowanie, „Dodaj zdjęcie” (POST) |
| `/collections`, `/collections/[id]` | tworzenie, zmiana nazwy (PUT), usuwanie kolekcji, usuwanie zdjęć z kolekcji |

## Jak to działa

- **Klient API**: `src/lib/api.ts` ma typy zgodne ze SPEC, klasy błędów (`ApiError` z `detail`,
  `NetworkError` dla niedostępnego backendu) i klucze zapytań. Wszystkie adresy, także
  `thumb_src` / `full_src` / `cover_src`, są budowane jako absolutne z `NEXT_PUBLIC_API_URL`.
- **Strumień wyników**: `src/lib/search-stream.ts` czyta `GET /api/search/stream` przez
  `response.body.getReader()` + `TextDecoder`. Parser z `src/lib/ndjson.ts` składa linie
  rozcięte między fragmentami. Każdy kafelek pojawia się, gdy tylko przyjdzie jego linia.
  `AbortController` przerywa strumień przy zmianie zapytania i odmontowaniu widoku. Wyniki
  żyją w magazynie na poziomie modułu, więc powrót z podstrony nie pobiera ich ponownie.
- **Obrazki**: `LazyImage` startuje dopiero w pobliżu ekranu (IntersectionObserver, margines
  200px). Czeka na miejsce we wspólnej kolejce (`src/lib/load-queue.ts`, maks. 4 równolegle),
  dekoduje obraz (`img.decode()`) i dopiero wtedy go pokazuje. Ma szkielet, stan błędu
  i zapasowy adres (miniatura ↔ pełny plik). To zwykłe `<img>`, bez `next/image`.
- **Podział kodu**: `next/dynamic` dla zdjęcia dnia, formularza edycji i formularza dodawania,
  `React.lazy` + `Suspense` dla okna „Dodaj do kolekcji”.
- **Stany**: ładowanie (szkielety), pusto, błąd z komunikatem `detail` z backendu oraz brak
  połączenia z backendem (komunikat w widoku i pasek pod nagłówkiem).

Konfiguracja Next.js pochodzi z `create-next-app`: Cache Components, Partial Prefetching
i React Compiler. Komponenty czytające URL (`useSearchParams`, `useParams`, `usePathname`)
są dlatego opakowane w `Suspense`.
