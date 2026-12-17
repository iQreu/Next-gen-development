# ScienceNet: projekt interfejsu „Stół świetlny”

Ten dokument opisuje wygląd i zachowanie frontendu. Kontrakt API i wymagania R1–R7 są w [SPEC.md](SPEC.md) i pozostają bez zmian.

## 1. Pomysł

Zanim zdjęcia NASA trafiły do sieci, archiwista wysypywał slajdy na **podświetlaną szybę**, przesuwał je, układał, oglądał przez lupę i zaznaczał najlepsze **ołówkiem do szkła**. Wybrane zdjęcie wkładał do **projektora i gasił światło**. ScienceNet odtwarza ten sposób pracy:

| Miejsce | Światło | Co robi użytkownik |
|---------|---------|--------------------|
| Stół (`/`) | zapalone | szuka, przesuwa i przybliża szybę, przekłada slajdy, zaznacza |
| Biblioteka (`/library`), kolekcje (`/collections`) | zapalone | porządkuje to, co jest w bazie |
| Projekcja (`/image/[id]`), pokaz kolekcji | zgaszone | ogląda jedno zdjęcie w ciemnym pokoju |

**Element, który ma zostać w pamięci:** to samo archiwum przekłada się na oczach użytkownika. Slajdy przylatują pojedynczo ze strumienia, a potem jednym ruchem układają się według roku, koloru albo ośrodka. Wszystko inne ma być ciche.

### Zasady

1. **Kolor należy do zdjęć i do ołówka użytkownika.** Interfejs jest ze szkła i atramentu. Kolor ołówka pojawia się tylko tam, gdzie zadziałał człowiek: zaznaczenie, kolekcja. Wyjątek: czerwień błędu i usuwania.
2. **Wyszukiwarka jest zawsze na pierwszym ekranie.** Zdjęcie dnia jest dodatkiem; gdy APOD nie odpowiada, strona wygląda na kompletną.
3. **Ruch tłumaczy, co się zmieniło.** Lądowanie slajdu, przełożenie stołu, zgaszenie światła. Nic się nie rusza samo, nie ma animacji na hover na każdym elemencie ani wjeżdżania sekcji przy przewijaniu.
4. **Szyba jest wygodą, nie przeszkodą.** Wszystko, co da się zrobić na szybie, da się zrobić klawiaturą, dotykiem i w zwykłym widoku listy.

### Czego unikamy

Czarnego kosmosu z gwiazdkami, gradientów i neonów, szkła z rozmyciem (glassmorphism), identycznych zaokrąglonych kart z miękkim cieniem, etykiet WERSALIKAMI nad nagłówkami, kroju maszynowego do etykiet, kropek „A · B · C”, strzałek „→” w przyciskach, emoji, numerków 01/02/03, wyróżniania jednego słowa w nagłówku. Nie używamy logo ani symboli NASA.

## 2. Tokeny

### Kolor

| Token | Wartość | Rola |
|-------|---------|------|
| `glass` | `#E3ECE7` | podświetlona szyba, tło jasnych widoków (zielonkawy odcień krawędzi szkła) |
| `mount` | `#FBFDFB` | ramka slajdu, pola, panele |
| `ink` | `#14302A` | tekst i główne przyciski na jasnym |
| `ink-soft` | `#48625A` | tekst drugorzędny na jasnym |
| `edge` | `#B4C6BD` | krawędzie i podziałki (dekoracyjne) |
| `edge-strong` | `#6F877D` | obrys pól formularzy (min. 3:1 do `mount` i `glass`) |
| `room` | `#16211E` | ciemny pokój projekcji |
| `room-raised` | `#22312C` | panele w ciemnym pokoju |
| `beam` | `#E9F1EC` | tekst w ciemnym pokoju |
| `beam-soft` | `#A3B8AE` | tekst drugorzędny w ciemnym pokoju |
| `pencil` | `#2440E0` | ołówek: bieżące zaznaczenie, focus na jasnym |
| `danger` | `#B3132B` (jasne), `#FF9A96` (ciemne) | błąd, usuwanie |

Ołówki kolekcji (kolor = `id % 6`): `#2440E0` niebieski, `#C2185B` malinowy, `#B35900` ochra, `#0B7A4B` zielony, `#7A2BBF` fioletowy, `#00728F` morski. Każdy ma min. 4.5:1 na `mount`. Nazwa kolekcji zawsze towarzyszy kolorowi, kolor nigdy nie jest jedyną informacją. W ciemnym pokoju ołówek rozjaśniamy (`color-mix` z bielą), aż osiągnie 4.5:1 do `room`.

Jedyny dozwolony gradient to światło szyby: jaśniejszy środek, lekkie ściemnienie do krawędzi.

### Typografia

Jedna rodzina: **Archivo** (zmienna, osie `wdth` 62–125 i `wght`, `latin` + `latin-ext`) z `next/font/google`. Charakter daje szerokość, nie drugi krój:

- **Szeroki** (`wdth` 118–125, `wght` 600–700, światło −0.02em): nagłówki, znak słowny, rok w układzie osi czasu.
- **Normalny** (`wdth` 100, `wght` 400/500/600): tekst i kontrolki.
- **Wąski** (`wdth` 70–78, `wght` 500–600): nadruk na ramce slajdu, podziałki, metadane.

Skala: 12, 14, 16, 18, 21, 28, 40, 64 px. Nadruk na slajdzie rośnie z ramką, ale na ekranie nigdy nie jest mniejszy niż 12 px. Cyfry tabelaryczne w podziałkach i licznikach. Wiersz tekstu do 70 znaków. Pisownia zdaniowa.

### Kształt i głębia

Ramka slajdu: kwadrat, róg 4 px, okienko z rogiem 2 px. Pola i przyciski: róg 8 px. Dolny pulpit: róg 14 px. Cień ma tylko to, co **leży na szybie** (slajd, pulpit, dialog): krótki, twardy przy krawędzi. Zaznaczony lub podniesiony slajd ma cień dłuższy.

### Ruch

- Lądowanie slajdu: 320 ms, z lekko większej skali i obrotu ±1.5° (obrót stały dla danego `id`) do pozycji.
- Przełożenie stołu: 620 ms, `cubic-bezier(.2,.8,.2,1)`, opóźnienie rośnie z odległością, razem maks. 900 ms. Tylko `transform`.
- Zgaszenie światła: przejście widoku (`<ViewTransition>`), zdjęcie ze slajdu morfuje w projekcję, tło ciemnieje 420 ms.
- `prefers-reduced-motion`: bez lotów, obrotów i morfów; stan zmienia się od razu lub przez krótkie przenikanie.

## 3. Elementy

### Slajd
Kwadratowa ramka z okienkiem, którego proporcje wynikają ze zdjęcia (pion, poziom, kwadrat; przed wczytaniem 3:2). Zdjęcie nigdy nie jest kadrowane na siłę. Na dole ramki nadruk wąskim krojem: tytuł (maks. 2 wiersze) i rok. Im mniej nadruku, tym wyższe miejsce na zdjęcie: bez niego zajmuje 85% wysokości ramki. Placeholder to nienaświetlone okienko, bez migoczącego gradientu.

### Znak ołówka
Odręczny, lekko niedomknięty owal SVG wokół slajdu, rysowany przez `stroke-dashoffset` (280 ms). Kilka wariantów kształtu wybieranych po `id`. To jest stan zaznaczenia. Towarzyszy mu prawdziwy checkbox z tytułem w etykiecie. Przy myszy pokazuje się w prawym górnym rogu slajdu pod kursorem albo z focusem. Na dotyku jest widoczny zawsze, więc leży w pasku nadruku, a nie na zdjęciu.

### Pulpit stołu
Pasek przy dolnej krawędzi ekranu: pole wyszukiwania, układ (`Trafność`, `Rok`, `Kolor`, `Ośrodek`), zoom, „Pokaż wszystko”, ołówek, lupa, przełącznik `Stół`/`Lista`. W jego górnym wierszu stoi liczba wyników, ich źródło i postęp („Na stole 48 z 318”), żeby slajdy nigdy ich nie zasłaniały. Gdy na stole nic nie ma, działa tylko pole wyszukiwania. Na telefonie pulpit zwija się do pola wyszukiwania i przycisku z pozostałymi opcjami.

**Ołówek** w ręku (`O`) zmienia kliknięcie: slajd zostaje zaznaczony zamiast otwarty. Przydaje się z daleka, gdzie checkbox byłby za mały.

### Pasek zaznaczenia
Wspólny dla stołu, biblioteki i kolekcji. Pojawia się przy dolnej krawędzi (na stole nad pulpitem) z pierwszym zaznaczonym slajdem: liczba, „Odznacz wszystko”, dalej działania widoku z najważniejszym na końcu. W bibliotece i kolekcjach w tym samym miejscu leżą komunikaty o tym, co się właśnie stało, z „Otwórz” albo „Cofnij”. Gdy naciśnięty przycisk znika razem ze slajdami, focus przechodzi na komunikat.

## 4. Widoki

### Stół `/`

```
┌───────────────────────────────────────────────────────────────┐
│ ScienceNet                     Szukaj   Biblioteka   Kolekcje │
│                                                               │
│     ▢ ▢ ▢ ▢ ▢ ▢ ▢ ▢ ▢         szyba: przeciąganie, kółko,     │
│     ▢ ▢ ⟮▢⟯ ▢ ▢ ▢ ▢ ▢ ▢       szczypanie, strzałki            │
│     ▢ ▢ ▢ ▢ ▢ ▢ ▢ …                                           │
│                                                               │
│   ┌───────────────────────────────────────────────────────┐   │
│   │ 318 wyników, z NASA                 Na stole 48 z 318 │   │
│   │ nebula        [Trafność Rok Kolor Ośrodek]  − +  Lupa │   │
│   └───────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────┘
```

- **Bez zapytania:** duży nagłówek i duże pole wyszukiwania na szybie, propozycje haseł jako opisane pudełka slajdów, obok slajdy z bazy (`GET /api/images`) rozłożone luźno wokół, zdjęcie dnia jako jeden większy slajd, jeśli jest dostępne. Pusta baza i brak APOD też wyglądają na skończone.
- **Z zapytaniem:** pole zjeżdża do pulpitu, slajdy lądują w miarę nadchodzenia linii NDJSON.
- **Układy:** trafność (siatka w kolejności NASA), rok (kolumny na osi czasu z podziałką), kolor (pasma odcieni, osobno szarości, w paśmie od jasnych do ciemnych), ośrodek (grupy z nazwą, np. JPL). Zdjęcia bez daty lub koloru mają własną, nazwaną grupę. Trafność wypełnia szerokość ekranu slajdami 190–240 px (większy ekran: więcej slajdów i większe). Pozostałe układy zaczynają się w oddaleniu, żeby od razu było widać kilka grup.
- **Kolor zdjęcia** liczymy w przeglądarce z miniatury po jej wczytaniu (`crossOrigin="anonymous"`, mały canvas). Wpisy użytkownika z obcych hostów mogą na to nie pozwolić: trafiają do grupy „Bez koloru”. W układzie kolorem wczytujemy wszystkie już odebrane miniatury, nadal przez kolejkę 4 naraz.
- **Pokaż wszystko** (`0`): mieści cały stół na ekranie. Dzieli go przy tym na nowo (więcej kolumn siatki, wyższe kolumny lat, dłuższe pasma), bo samo oddalenie daje wąski pasek pośrodku pustej szyby. Slajdy nie schodzą poniżej 24 px, więc przy wielu latach na telefonie oś czasu nadal trzeba przesuwać. Drugie naciśnięcie wraca na początek stołu w zwykłym podziale. Ręczne przybliżenie podziału nie cofa: pod ręką nic się samo nie przestawia.
- **Kamera należy do użytkownika.** Slajdy, które dolatują, nie przerywają przesuwania ani przybliżania. Dopóki użytkownik nie ruszy szyby, widok sam dopasowuje się do wyników.
- **Przybliżenie semantyczne** według szerokości slajdu na ekranie: do 100 px samo zdjęcie, od 100 px jeden wiersz tytułu i rok, od 140 px dwa wiersze, od 250 px także ośrodek i źródło. W układzie według lat rok stoi tylko na podziałce.
- **Doczytywanie:** w układzie według trafności samo, gdy brzeg wyników zbliża się do ekranu. W innych układach i w widoku całego stołu przyciskiem „Wczytaj więcej”: tam nowe zdjęcia przestawiają slajdy, więc decyduje użytkownik.
- **Wydajność:** w DOM tylko slajdy w pobliżu widocznego obszaru; 1000 slajdów ma działać płynnie. Przesuwanie nie wywołuje renderu Reacta.
- **Lista:** ten sam zbiór jako zwykła, przewijana siatka, pogrupowana tak jak wybrany układ. Małe grupy stoją obok siebie w jednym rzędzie. Domyślny jest stół, wybór pamiętamy w `localStorage`.
- **Lupa:** okrągłe szkło pod kursorem pokazujące miniaturę w pełnej rozdzielczości. Tylko dla precyzyjnego wskaźnika, włączana przyciskiem lub `L`.
- **Historia:** pierwsze wyszukiwanie z ekranu startowego dodaje wpis w historii, zmiana hasła go podmienia. „Wstecz” prowadzi z wyników na ekran startowy, a nie przez wszystkie wypróbowane słowa.

### Projekcja `/image/[id]`
Ciemny pokój, zdjęcie możliwie duże, na nim nic. Obok (na telefonie pod spodem) panel: tytuł, data, ośrodek, autor, opis, słowa kluczowe jako linki do wyszukiwania. Poprzednie i następne z miejsca, z którego przyszedł użytkownik (przyciski i strzałki). Edycja (PATCH), dodanie do kolekcji, usunięcie z potwierdzeniem, link do oryginału. Opis pojawia się od razu po angielsku i zmienia na polski, gdy tłumaczenie jest gotowe; nad nim informacja, że tłumaczenie jest maszynowe, i przycisk „Pokaż oryginał”. Bez tłumaczenia zostaje oryginał z wyjaśnieniem. „Zapal światło” (też `Esc`) wraca do stołu lub biblioteki: ostatnio oglądany slajd jest na ekranie i ma focus, także po przejściu wielu zdjęć dalej. Usunięcie zdjęcia też wraca do listy, a focus dostaje sąsiedni slajd.

- Kliknięty slajd trafia na ekran od razu, z tym, co już wiadomo: miniaturą, tytułem i datą. Pełny plik podmienia miniaturę, gdy się wczyta.
- Między slajdem a projekcją leci samo zdjęcie, ramka zostaje na stole. Przycisk „Wstecz” w przeglądarce wraca w to samo miejsce, ale bez tego przejścia (React pomija je przy `popstate`).
- „Następne” nie kończy się na ostatnim wczytanym slajdzie: przy wynikach według trafności projekcja sama dobiera kolejne strony i pokazuje pozycję w całości („61 z 318”).
- Na telefonie „Poprzednie” i „Następne” to ikony. Pasek ze źródłem zdjęć jest pod dolną krawędzią ekranu, żeby przyciski stały zawsze w tym samym miejscu.


### Biblioteka `/library`
Arkusze ze slajdami: zwykłe przewijanie, gęsta siatka, filtry (tekst, źródło), zaznaczanie ołówkiem i dodawanie wielu do kolekcji, „Dodaj zdjęcie” (POST) w panelu bocznym z podglądem slajdu na żywo. Kolejne strony przez infinite scroll.

### Kolekcje `/collections`, `/collections/[id]`
Lista kolekcji jako stosy slajdów ze znakiem w kolorze ołówka kolekcji. W środku siatka, edycja, usuwanie, wyjmowanie zdjęć (pojedynczo ✕ na slajdzie, przy dotyku przez zaznaczenie) oraz **Pokaz**: pełnoekranowa projekcja kolejnych zdjęć (strzałki, spacja zatrzymuje, Esc kończy, postęp widoczny, bez autostartu przy ograniczonym ruchu). „Cofnij” po wyjęciu odkłada zdjęcie na koniec kolekcji, bo API układa je według czasu dodania.

## 5. Stany
Ładowanie: nienaświetlone slajdy. Pusto: co zrobić dalej. Błąd: co się stało i przycisk ponowienia, tekst z `detail`. Brak backendu: jeden pasek u góry. Źródło wyników (NASA, baza, awaryjnie z bazy) zawsze opisane słowami.

## 6. Dostępność
WCAG 2.2 AA. Widoczny focus (2 px `pencil` na jasnym, `beam` na ciemnym). Slajdy to linki w kolejności wyników; focus przesuwa szybę tak, by slajd był widoczny. Strzałki przechodzą między slajdami, spacja zaznacza, `+`/`−`/`0` sterują zoomem (pełna lista w [frontend/README.md](../frontend/README.md)). Gdy zmienia się widok albo znika naciśnięty przycisk, focus przechodzi do treści widoku albo do komunikatu, a nie na początek strony. Skróty nie działają podczas pisania. Cele dotykowe min. 44 px na dotyku. Zmiany ogłaszane przez `role="status"`.

## 7. Podział modułów

```
src/app/                 trasy, layout, globals.css (tokeny, klasy bazowe, view transitions)
src/components/ui/       button, icon, dialog, field, segmented, states, slide-mount, pencil-mark, lazy-image, desk
src/components/shell/    site-header, site-mark, backend-status, shell-mode (światło i układ strony)
src/features/table/      stół: kamera, układy, wirtualizacja, pulpit, lupa, lista, ekran startowy
src/features/library/    biblioteka, usuwanie wielu zdjęć i formularz dodawania
src/features/collections/ lista, szczegóły, pokaz, dodawanie do kolekcji
src/features/projection/ projekcja i edycja zdjęcia
src/lib/                 dane i wspólne narzędzia: api, ndjson, search-stream, load-queue, image-overrides,
                         selection, sequence, image-color, navigation, keyboard, motion
```
