# ScienceNet: frontend

Next.js (App Router, TypeScript, Tailwind CSS 4) działający jako SPA, z TanStack Query do danych.
Kontrakt z backendem opisuje [`docs/SPEC.md`](../docs/SPEC.md) (sekcje 6 i 7), a wygląd i zachowanie
interfejsu [`docs/DESIGN.md`](../docs/DESIGN.md).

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
| `npm test` | testy jednostkowe (wbudowany runner Node, bez zależności) |

## Widoki

| Trasa | Zawartość |
|-------|-----------|
| `/` | ekran startowy: wyszukiwarka, przykładowe hasła, zdjęcie dnia (APOD) i slajdy z bazy |
| `/?q=` | stół: wyniki ze strumienia NDJSON na szybie, którą można przesuwać i przybliżać; układ według trafności, roku, koloru i ośrodka; ołówek, lupa; te same wyniki jako lista |
| `/image/[id]` | projekcja: duże zdjęcie (`full_src`), podgląd 100%, opis, poprzednie i następne, edycja (PATCH), usuwanie, dodawanie do kolekcji |
| `/library` | wszystko z bazy (`GET /api/images`), filtr tekstu i źródła w adresie, zaznaczanie wielu zdjęć, „Dodaj zdjęcie” (POST) |
| `/collections`, `/collections/[id]` | tworzenie, edycja (PUT) i usuwanie kolekcji, wyjmowanie zdjęć, pokaz slajdów |

### Skróty klawiaturowe

Nie działają podczas pisania ani wtedy, gdy otwarte jest okno dialogowe (poza jego własnymi).

| Gdzie | Klawisze |
|-------|----------|
| Stół | strzałki: następny slajd w danym kierunku; `Enter`: otwórz; spacja: zaznacz slajd z focusem; `+` / `-`: przybliż / oddal; `0`: pokaż wszystko, drugi raz: początek stołu; `O`: ołówek; `L`: lupa (tylko z myszą); `Esc`: odłóż ołówek i lupę |
| Stół myszą i dotykiem | przeciąganie i kółko przesuwają; `Ctrl` + kółko i szczypanie przybliżają |
| Lista | `Enter`, spacja, `O` i `Esc` jak na stole |
| Projekcja | `←` / `→`: poprzednie / następne; `Esc`: zapal światło |
| Pokaz | `←` / `→` (także `Page Up` / `Page Down`), `Home`, `End`; spacja: zatrzymaj lub wznów; `Esc`: zakończ |

## Struktura

```
src/app/                  trasy, layout, globals.css (tokeny, światło, przejścia widoków)
src/components/shell/     nagłówek, stopka, pasek „brak połączenia”, światło i układ strony
src/components/ui/        wspólne elementy: slajd, ołówek, LazyImage, przyciski, pola, okna, stany,
                          pasek zaznaczenia i komunikaty
src/features/table/       stół: kamera, układy, pulpit, lupa, lista, ekran startowy
src/features/projection/  projekcja i edycja zdjęcia
src/features/library/     biblioteka, dodawanie i usuwanie zdjęć
src/features/collections/ kolekcje, okno „Dodaj do kolekcji”, pokaz
src/lib/                  klient API, strumień, kolejka obrazków, stan wspólny dla widoków
```

Widok importuje z `components` i `lib`. Między widokami wspólne jest tylko okno „Dodaj do kolekcji”.

## Jak to działa

- **Klient API**: `src/lib/api.ts` ma typy zgodne ze SPEC, klasy błędów (`ApiError` z `detail`,
  `NetworkError` dla niedostępnego backendu) i klucze zapytań. Wszystkie adresy, także
  `thumb_src` / `full_src` / `cover_src`, są budowane jako absolutne z `NEXT_PUBLIC_API_URL`.
  Błędy 422 tłumaczy na polskie komunikaty przy polach `src/lib/errors.ts`.
- **Strumień wyników**: `src/lib/search-stream.ts` czyta `GET /api/search/stream` przez
  `response.body.getReader()` + `TextDecoder`. Parser z `src/lib/ndjson.ts` składa linie
  rozcięte między fragmentami. Każdy slajd ląduje, gdy tylko przyjdzie jego linia.
  `AbortController` przerywa strumień przy zmianie zapytania i ukryciu widoku. Wyniki
  żyją w magazynie na poziomie modułu, więc powrót z projekcji nie pobiera ich ponownie,
  a projekcja może wczytać kolejną stronę, gdy zbliża się do końca.
- **Stół**: `glass-camera.ts` trzyma położenie szyby poza Reactem i zapisuje je wprost do DOM,
  raz na klatkę. React renderuje tylko wtedy, gdy slajdy wchodzą w pobliże ekranu albo z niego
  wychodzą. Układy to czyste funkcje (`groups.ts`, `layout.ts`), a przełożenie slajdów to animacja
  od starego do nowego miejsca (`flights.ts`).
- **Obrazki**: `LazyImage` startuje dopiero w pobliżu ekranu (IntersectionObserver, margines
  200px; na stole decyduje kamera). Czeka na miejsce we wspólnej kolejce
  (`src/lib/load-queue.ts`, maks. 4 równolegle), dekoduje obraz (`img.decode()`) i dopiero wtedy
  go pokazuje. Nieudane zdjęcie zostawia puste okienko z przyciskiem „Wczytaj ponownie”.
  To zwykłe `<img>`, bez `next/image`.
- **Kolory**: `src/lib/image-color.ts` liczy dominujący kolor z miniatury w przeglądarce.
  Miniatury spoza ekranu mają w kolejce niski priorytet.
- **Powrót do miejsca**: ukryte widoki zostają zamontowane (Cache Components), więc stół, filtry
  i przewinięcie są takie, jak zostały. `src/lib/navigation.ts` pamięta, który slajd był otwarty,
  wraca do ostatnio oglądanego i pilnuje, żeby oglądanie zdjęć nie zapychało historii przeglądarki.
- **Podział kodu**: `next/dynamic` dla listy, lupy, pokazu, formularzy, okna „Dodaj do kolekcji”
  oraz zdjęć na ekranie startowym (ze zdjęciem dnia).
- **Stany**: ładowanie (nienaświetlone slajdy), pusto, błąd z komunikatem `detail` z backendu oraz
  brak połączenia z backendem (komunikat w widoku i pasek pod nagłówkiem).

Konfiguracja Next.js pochodzi z `create-next-app`: Cache Components, Partial Prefetching
i React Compiler. Komponenty czytające URL (`useSearchParams`, `useParams`, `usePathname`)
są dlatego opakowane w `Suspense`.

## Testy

`npm test` uruchamia pliki `src/**/*.test.mts` w Node, bez przeglądarki i bez backendu. Obejmują logikę:
parser NDJSON, kolejkę ładowania, licznik slajdów w drodze, zaznaczenie, kolejność zdjęć, układy stołu
i kamerę, dobór slajdów startowych, kolory, formularze i podpisy. Pliki, które wczytuje runner, importują
sąsiadów z rozszerzeniem `.ts`. Widoków testy nie obejmują: sprawdź je w przeglądarce.
