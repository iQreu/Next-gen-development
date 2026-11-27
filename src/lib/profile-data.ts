import type { Post, Sphere, User } from "./types";
import { ME, posts, users } from "./data";

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

export interface Experience {
  role: string;
  company: string;
  companyHue: number;
  /** Start and end year; no `to` means the role is current. */
  period: { from: number; to?: number };
  place: string;
  description: string[];
}

export interface Education {
  school: string;
  degree: string;
  period: { from: number; to: number };
  hue: number;
}

export interface Skill {
  name: string;
  endorsements: number;
  /** A few handles of people who endorsed the skill. */
  endorsers: string[];
}

export interface Language {
  name: string;
  level: string;
}

export type LifeEventKind =
  | "przeprowadzka"
  | "slub"
  | "podroz"
  | "nowe-hobby"
  | "rodzina"
  | "zwierzak"
  | "studia";

export interface LifeEvent {
  year: number;
  title: string;
  kind: LifeEventKind;
}

export interface ProfilePhoto {
  seed: string;
  alt: string;
  sphere: Sphere;
}

export interface Profile {
  handle: string;
  /** Used for gendered Polish copy ("Otwarta na pracę" / "Otwarty na pracę"). */
  gender: "f" | "m";
  /** "O mnie": the professional summary. */
  about: string;
  experience: Experience[];
  education: Education[];
  skills: Skill[];
  languages: Language[];
  hometown: string;
  interests: string[];
  lifeEvents: LifeEvent[];
  photos: ProfilePhoto[];
  featuredPostId?: string;
  friendsCount: number;
  contactsCount: number;
}

export const lifeEventLabels: Record<LifeEventKind, string> = {
  przeprowadzka: "Przeprowadzka",
  slub: "Ślub",
  podroz: "Podróż",
  "nowe-hobby": "Nowe hobby",
  rodzina: "Rodzina",
  zwierzak: "Nowy domownik",
  studia: "Studia",
};

/** Year used as "now" in the mock data. */
export const CURRENT_YEAR = 2026;

/* -------------------------------------------------------------------------- */
/* Fictional companies                                                        */
/* -------------------------------------------------------------------------- */

const companyHues: Record<string, number> = {
  Fernwave: 160,
  "Ostro Labs": 220,
  Kanwa: 45,
  "Brzask Energia": 270,
  "Szyna Logistics": 0,
  "Wydma Studio": 25,
  "Lumen Atlas": 200,
  "Kompas Health": 140,
  "Pasieka Games": 55,
};

export function companyHue(company: string, fallback = 180): number {
  return companyHues[company] ?? fallback;
}

/* -------------------------------------------------------------------------- */
/* Deterministic randomness (stable across server and client)                 */
/* -------------------------------------------------------------------------- */

function hashString(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Small seeded PRNG (mulberry32) returning numbers in [0, 1). */
export function seededRandom(seed: string): () => number {
  let a = hashString(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: readonly T[], seed: string): T[] {
  const rand = seededRandom(seed);
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/* -------------------------------------------------------------------------- */
/* Hand-written profiles                                                      */
/* -------------------------------------------------------------------------- */

const richProfiles: Record<string, Profile> = {
  "marta-kowalczyk": {
    handle: "marta-kowalczyk",
    gender: "f",
    about:
      "Projektuję produkty finansowe dla ludzi, którzy wieczorem są zmęczeni, a nie dla demo na konferencji. Od ośmiu lat łączę badania z użytkownikami z projektowaniem interfejsów, a od dwóch rozwijam design system Fernwave. Najlepiej pracuje mi się w małych zespołach z inżynierami przy jednym stole i z jasno zmierzonym celem.",
    experience: [
      {
        role: "Product designerka",
        company: "Fernwave",
        companyHue: companyHue("Fernwave"),
        period: { from: 2022 },
        place: "Kraków, hybrydowo",
        description: [
          "Prowadzę projekt przelewów i płatności cyklicznych w aplikacji mobilnej",
          "Współtworzę design system razem z zespołem frontendu",
          "Skróciłam czas wypełniania formularza przelewu z 74 do 41 sekund",
        ],
      },
      {
        role: "UX designerka",
        company: "Kanwa",
        companyHue: companyHue("Kanwa"),
        period: { from: 2019, to: 2022 },
        place: "Wrocław",
        description: [
          "Projektowałam sklepy internetowe i kampanie dla klientów studia",
          "Wprowadziłam testy użyteczności do każdego projektu dłuższego niż miesiąc",
        ],
      },
      {
        role: "Młodsza projektantka UI",
        company: "Wydma Studio",
        companyHue: companyHue("Wydma Studio"),
        period: { from: 2018, to: 2019 },
        place: "Kraków",
        description: [
          "Rysowałam ekrany aplikacji dla startupów na etapie pierwszej wersji",
          "Nauczyłam się, że prototyp w tydzień uczy więcej niż specyfikacja w miesiąc",
        ],
      },
    ],
    education: [
      {
        school: "Uniwersytet Jagielloński",
        degree: "Studia podyplomowe, psychologia poznawcza w projektowaniu",
        period: { from: 2020, to: 2021 },
        hue: 15,
      },
      {
        school: "Akademia Sztuk Pięknych w Krakowie",
        degree: "Magisterium, projektowanie komunikacji wizualnej",
        period: { from: 2013, to: 2018 },
        hue: 340,
      },
    ],
    skills: [
      { name: "Badania z użytkownikami", endorsements: 42, endorsers: ["bartek-wojcik", "piotr-zielinski", "tomasz-wierzbicki"] },
      { name: "Projektowanie interakcji", endorsements: 38, endorsers: ["piotr-zielinski", "ola-nowak", "kuba-lis"] },
      { name: "Design system", endorsements: 31, endorsers: ["piotr-zielinski", "bartek-wojcik"] },
      { name: "Figma", endorsements: 27, endorsers: ["kuba-lis", "julia-sikora"] },
      { name: "Prowadzenie warsztatów", endorsements: 15, endorsers: ["ewa-dabrowska", "bartek-wojcik"] },
      { name: "Dostępność cyfrowa", endorsements: 12, endorsers: ["piotr-zielinski"] },
    ],
    languages: [
      { name: "Polski", level: "Ojczysty" },
      { name: "Angielski", level: "C1, biegły" },
      { name: "Hiszpański", level: "A2, podstawowy" },
    ],
    hometown: "Nowy Sącz",
    interests: ["Ceramika", "Wędrówki po Tatrach", "Wspinaczka", "Kino skandynawskie", "Fermentowanie"],
    lifeEvents: [
      { year: 2026, title: "Zaczęłam kurs ceramiki", kind: "nowe-hobby" },
      { year: 2024, title: "Trzy tygodnie w Andaluzji", kind: "podroz" },
      { year: 2022, title: "Powrót do Krakowa", kind: "przeprowadzka" },
      { year: 2019, title: "Przeprowadzka do Wrocławia", kind: "przeprowadzka" },
      { year: 2018, title: "Obrona dyplomu na ASP", kind: "studia" },
    ],
    photos: [
      { seed: "kinnect-ceramic-mug", alt: "Ręcznie robiony kubek na stole warsztatowym", sphere: "zycie" },
      { seed: "kinnect-marta-tatry", alt: "Szlak w Tatrach we mgle", sphere: "zycie" },
      { seed: "kinnect-marta-workshop", alt: "Karteczki z warsztatu na szklanej ścianie", sphere: "praca" },
      { seed: "kinnect-marta-andaluzja", alt: "Biała uliczka w andaluzyjskim miasteczku", sphere: "zycie" },
      { seed: "kinnect-marta-talk", alt: "Wystąpienie na meetupie Design w Krakowie", sphere: "praca" },
      { seed: "kinnect-marta-climb", alt: "Ścianka wspinaczkowa w Podgórzu", sphere: "zycie" },
      { seed: "kinnect-marta-desk", alt: "Biurko z wydrukami ekranów aplikacji", sphere: "praca" },
      { seed: "kinnect-marta-kiln", alt: "Piec ceramiczny w pracowni", sphere: "zycie" },
      { seed: "kinnect-marta-team", alt: "Zespół produktowy Fernwave na wyjeździe", sphere: "praca" },
    ],
    featuredPostId: "pp-marta-1",
    friendsCount: 284,
    contactsCount: 612,
  },

  "tomasz-wierzbicki": {
    handle: "tomasz-wierzbicki",
    gender: "m",
    about:
      "Buduję platformę danych w Ostro Labs i pilnuję, żeby systemy rozproszone nie były bardziej rozproszone, niż trzeba. Lubię problemy, które wymagają najpierw kartki papieru, a dopiero potem klawiatury. Mentoruję inżynierów, którzy chcą przejść z pisania funkcji do projektowania systemów.",
    experience: [
      {
        role: "Staff engineer",
        company: "Ostro Labs",
        companyHue: companyHue("Ostro Labs"),
        period: { from: 2023 },
        place: "Warszawa, hybrydowo",
        description: [
          "Odpowiadam za architekturę platformy danych używanej przez 14 zespołów",
          "Prowadzę przeglądy projektów technicznych i program mentoringu",
        ],
      },
      {
        role: "Senior software engineer",
        company: "Ostro Labs",
        companyHue: companyHue("Ostro Labs"),
        period: { from: 2021, to: 2023 },
        place: "Warszawa",
        description: [
          "Przepisałem główny pipeline ingestii z cotygodniowych awarii do 99,95% dostępności",
          "Wprowadziłem kontrakty danych między zespołami",
        ],
      },
      {
        role: "Backend developer",
        company: "Szyna Logistics",
        companyHue: companyHue("Szyna Logistics"),
        period: { from: 2016, to: 2021 },
        place: "Łódź",
        description: [
          "Rozwijałem system planowania tras dla 3 tysięcy przewoźników",
          "Migrowałem monolit do usług w Go, krok po kroku i bez przestojów",
        ],
      },
      {
        role: "Programista Java",
        company: "Lumen Atlas",
        companyHue: companyHue("Lumen Atlas"),
        period: { from: 2014, to: 2016 },
        place: "Warszawa",
        description: ["Utrzymywałem API map i wyszukiwania adresów"],
      },
    ],
    education: [
      {
        school: "Politechnika Warszawska",
        degree: "Magisterium, informatyka",
        period: { from: 2009, to: 2014 },
        hue: 0,
      },
    ],
    skills: [
      { name: "Systemy rozproszone", endorsements: 64, endorsers: ["ewa-dabrowska", "piotr-zielinski", "zofia-mazur"] },
      { name: "Go", endorsements: 51, endorsers: ["piotr-zielinski", "bartek-wojcik"] },
      { name: "Kubernetes", endorsements: 47, endorsers: ["zofia-mazur", "julia-sikora"] },
      { name: "Architektura oprogramowania", endorsements: 39, endorsers: ["marta-kowalczyk", "ewa-dabrowska"] },
      { name: "Mentoring", endorsements: 22, endorsers: ["adam-krol", "piotr-zielinski"] },
    ],
    languages: [
      { name: "Polski", level: "Ojczysty" },
      { name: "Angielski", level: "C2, biegły" },
      { name: "Niemiecki", level: "B1, komunikatywny" },
    ],
    hometown: "Płock",
    interests: ["Kawa z ekspresu kolbowego", "Koty", "Biegi długodystansowe", "Fotografia analogowa", "Jazz"],
    lifeEvents: [
      { year: 2025, title: "Pierwszy maraton, Lizbona", kind: "podroz" },
      { year: 2023, title: "Adoptowaliśmy drugiego kota, Bajta", kind: "zwierzak" },
      { year: 2021, title: "Ślub z Anią", kind: "slub" },
      { year: 2021, title: "Przeprowadzka do Warszawy", kind: "przeprowadzka" },
      { year: 2014, title: "Koniec studiów na PW", kind: "studia" },
    ],
    photos: [
      { seed: "kinnect-tomasz-cats", alt: "Dwa koty śpiące na parapecie", sphere: "zycie" },
      { seed: "kinnect-story-conf", alt: "Scena konferencji technicznej przed prelekcją", sphere: "praca" },
      { seed: "kinnect-tomasz-espresso", alt: "Ekspres kolbowy i filiżanka espresso", sphere: "zycie" },
      { seed: "kinnect-tomasz-lisbon", alt: "Biegacze na moście w Lizbonie", sphere: "zycie" },
      { seed: "kinnect-tomasz-diagram", alt: "Diagram architektury na tablicy w kuchni biura", sphere: "praca" },
      { seed: "kinnect-tomasz-film", alt: "Analogowy aparat i rolka filmu", sphere: "zycie" },
      { seed: "kinnect-tomasz-team", alt: "Zespół platformy Ostro Labs na hackathonie", sphere: "praca" },
      { seed: "kinnect-tomasz-wedding", alt: "Para młoda w ogrodzie", sphere: "zycie" },
    ],
    featuredPostId: "p5",
    friendsCount: 198,
    contactsCount: 1240,
  },

  "kuba-lis": {
    handle: "kuba-lis",
    gender: "m",
    about:
      "Badam, jak ludzie naprawdę korzystają z produktów, i opowiadam o tym zespołom tak, żeby chciały coś zmienić. Prowadzę wywiady, testy użyteczności i badania terenowe, a wyniki często pokazuję na zdjęciach zamiast w tabelkach. Szukam teraz dłuższego projektu w zespole produktowym, najchętniej zdalnie albo w Trójmieście.",
    experience: [
      {
        role: "UX researcher i fotograf",
        company: "Własna działalność",
        companyHue: 30,
        period: { from: 2023 },
        place: "Gdańsk, zdalnie",
        description: [
          "Prowadzę badania dla fintechów i firm z branży zdrowotnej",
          "Robię reportaże zdjęciowe z badań terenowych dla zespołów produktowych",
        ],
      },
      {
        role: "UX researcher",
        company: "Fernwave",
        companyHue: companyHue("Fernwave"),
        period: { from: 2020, to: 2023 },
        place: "Kraków",
        description: [
          "Zbudowałem panel badawczy z 1 200 klientami banku",
          "Przeprowadziłem ponad 300 wywiadów z użytkownikami aplikacji",
        ],
      },
      {
        role: "Badacz UX",
        company: "Kompas Health",
        companyHue: companyHue("Kompas Health"),
        period: { from: 2018, to: 2020 },
        place: "Gdańsk",
        description: ["Badałem, jak pacjenci umawiają wizyty i dlaczego ich nie odwołują"],
      },
    ],
    education: [
      {
        school: "Uniwersytet Gdański",
        degree: "Magisterium, socjologia",
        period: { from: 2012, to: 2017 },
        hue: 210,
      },
    ],
    skills: [
      { name: "Wywiady pogłębione", endorsements: 37, endorsers: ["marta-kowalczyk", "julia-sikora", "piotr-zielinski"] },
      { name: "Testy użyteczności", endorsements: 29, endorsers: ["marta-kowalczyk", "bartek-wojcik"] },
      { name: "Fotografia reportażowa", endorsements: 24, endorsers: ["natalia-wrobel", "julia-sikora"] },
      { name: "Synteza badań", endorsements: 18, endorsers: ["marta-kowalczyk"] },
      { name: "Lightroom", endorsements: 9, endorsers: ["natalia-wrobel"] },
    ],
    languages: [
      { name: "Polski", level: "Ojczysty" },
      { name: "Angielski", level: "C1, biegły" },
      { name: "Szwedzki", level: "A2, podstawowy" },
    ],
    hometown: "Gdynia",
    interests: ["Fotografia", "Morsowanie", "Żeglarstwo", "Bałtyk o świcie", "Kino dokumentalne"],
    lifeEvents: [
      { year: 2026, title: "Własna ciemnia w piwnicy", kind: "nowe-hobby" },
      { year: 2025, title: "Rowerem dookoła Bornholmu", kind: "podroz" },
      { year: 2023, title: "Pierwsza łódka, kupiona na spółkę z bratem", kind: "nowe-hobby" },
      { year: 2023, title: "Powrót nad morze, do Gdańska", kind: "przeprowadzka" },
      { year: 2020, title: "Przeprowadzka do Krakowa", kind: "przeprowadzka" },
    ],
    photos: [
      { seed: "kinnect-baltic-dawn", alt: "Spokojne morze o świcie z molo w tle", sphere: "zycie" },
      { seed: "kinnect-story-sea", alt: "Fale rozbijające się o falochron", sphere: "zycie" },
      { seed: "kinnect-kuba-boat", alt: "Mała żaglówka przy kei", sphere: "zycie" },
      { seed: "kinnect-kuba-field", alt: "Notatki z badania terenowego na kolanach", sphere: "praca" },
      { seed: "kinnect-kuba-bornholm", alt: "Rower oparty o skały na Bornholmie", sphere: "zycie" },
      { seed: "kinnect-kuba-darkroom", alt: "Odbitki schnące w ciemni", sphere: "zycie" },
      { seed: "kinnect-kuba-lab", alt: "Stanowisko do testów użyteczności z kamerą", sphere: "praca" },
      { seed: "kinnect-kuba-portrait", alt: "Portret rybaka w porcie", sphere: "zycie" },
      { seed: "kinnect-kuba-wall", alt: "Ściana z wnioskami z badań", sphere: "praca" },
      { seed: "kinnect-kuba-winter", alt: "Zimowa plaża w Gdyni", sphere: "zycie" },
    ],
    featuredPostId: "p2",
    friendsCount: 512,
    contactsCount: 340,
  },

  "zofia-mazur": {
    handle: "zofia-mazur",
    gender: "f",
    about:
      "Kieruję technologią w Brzask Energia, gdzie prognozujemy produkcję prądu z wiatru i słońca. Wierzę w małe, samodzielne zespoły, jawne decyzje i dokumenty zamiast spotkań. Rekrutuję ludzi ciekawych świata, którzy lubią dane bardziej niż slajdy.",
    experience: [
      {
        role: "CTO",
        company: "Brzask Energia",
        companyHue: companyHue("Brzask Energia"),
        period: { from: 2022 },
        place: "Poznań",
        description: [
          "Prowadzę 46-osobowy dział technologii w pięciu zespołach",
          "Wdrożyłam prognozy produkcji z dokładnością o 18% wyższą niż poprzedni model",
        ],
      },
      {
        role: "VP of engineering",
        company: "Brzask Energia",
        companyHue: companyHue("Brzask Energia"),
        period: { from: 2020, to: 2022 },
        place: "Poznań",
        description: ["Zbudowałam zespół danych od zera do 12 osób"],
      },
      {
        role: "Engineering manager",
        company: "Ostro Labs",
        companyHue: companyHue("Ostro Labs"),
        period: { from: 2016, to: 2020 },
        place: "Warszawa",
        description: [
          "Prowadziłam zespół narzędzi analitycznych",
          "Wprowadziłam dokumenty decyzyjne zamiast cotygodniowych spotkań statusowych",
        ],
      },
      {
        role: "Programistka Python",
        company: "Lumen Atlas",
        companyHue: companyHue("Lumen Atlas"),
        period: { from: 2012, to: 2016 },
        place: "Warszawa",
        description: ["Pisałam algorytmy wyznaczania tras dla aplikacji mapowej"],
      },
    ],
    education: [
      {
        school: "Politechnika Poznańska",
        degree: "Magisterium, automatyka i robotyka",
        period: { from: 2007, to: 2012 },
        hue: 230,
      },
    ],
    skills: [
      { name: "Przywództwo techniczne", endorsements: 88, endorsers: ["tomasz-wierzbicki", "julia-sikora", "ewa-dabrowska"] },
      { name: "Python", endorsements: 71, endorsers: ["julia-sikora", "tomasz-wierzbicki"] },
      { name: "Budowanie zespołów", endorsements: 52, endorsers: ["ewa-dabrowska", "ola-nowak"] },
      { name: "Prognozowanie szeregów czasowych", endorsements: 45, endorsers: ["julia-sikora"] },
      { name: "Energetyka odnawialna", endorsements: 33, endorsers: ["michal-jasinski", "julia-sikora"] },
    ],
    languages: [
      { name: "Polski", level: "Ojczysty" },
      { name: "Angielski", level: "C2, biegły" },
      { name: "Francuski", level: "B2, swobodny" },
    ],
    hometown: "Kalisz",
    interests: ["Żeglarstwo", "Szachy", "Ogród działkowy", "Kolarstwo gravelowe"],
    lifeEvents: [
      { year: 2025, title: "Rejs po Mazurach z córką", kind: "podroz" },
      { year: 2022, title: "Na świecie pojawiła się Lena", kind: "rodzina" },
      { year: 2020, title: "Powrót do Poznania", kind: "przeprowadzka" },
      { year: 2014, title: "Ślub z Markiem", kind: "slub" },
    ],
    photos: [
      { seed: "kinnect-story-turbine", alt: "Turbiny wiatrowe na polu o zachodzie słońca", sphere: "praca" },
      { seed: "kinnect-zofia-sail", alt: "Żagiel na jeziorze w Mazurach", sphere: "zycie" },
      { seed: "kinnect-zofia-chess", alt: "Partia szachów w parku", sphere: "zycie" },
      { seed: "kinnect-zofia-offsite", alt: "Zespół Brzask Energia na wyjeździe integracyjnym", sphere: "praca" },
      { seed: "kinnect-zofia-garden", alt: "Grządki pomidorów na działce", sphere: "zycie" },
      { seed: "kinnect-zofia-gravel", alt: "Rower gravelowy na leśnej drodze", sphere: "zycie" },
    ],
    featuredPostId: "p3",
    friendsCount: 96,
    contactsCount: 2840,
  },

  "piotr-zielinski": {
    handle: "piotr-zielinski",
    gender: "m",
    about:
      "Piszę frontend w Fernwave i dbam o to, żeby komponenty design systemu działały tak samo dobrze z klawiatury, jak z myszką. Lubię refaktory, które da się zmierzyć, i code review, po których obie strony czegoś się uczą.",
    experience: [
      {
        role: "Frontend developer",
        company: "Fernwave",
        companyHue: companyHue("Fernwave"),
        period: { from: 2021 },
        place: "Kraków, hybrydowo",
        description: [
          "Rozwijam bibliotekę komponentów design systemu w React i TypeScript",
          "Przepisałem formularze przelewów, czas wypełnienia spadł o 45%",
          "Prowadzę wewnętrzne warsztaty z dostępności",
        ],
      },
      {
        role: "Junior frontend developer",
        company: "Kanwa",
        companyHue: companyHue("Kanwa"),
        period: { from: 2019, to: 2021 },
        place: "Wrocław",
        description: ["Wdrażałem strony kampanii i sklepy dla klientów studia"],
      },
      {
        role: "Stażysta",
        company: "Pasieka Games",
        companyHue: companyHue("Pasieka Games"),
        period: { from: 2018, to: 2018 },
        place: "Kraków",
        description: ["Tworzyłem narzędzia do podglądu poziomów gry w przeglądarce"],
      },
    ],
    education: [
      {
        school: "AGH w Krakowie",
        degree: "Inżynier, informatyka",
        period: { from: 2015, to: 2019 },
        hue: 120,
      },
    ],
    skills: [
      { name: "React", endorsements: 44, endorsers: ["marta-kowalczyk", "bartek-wojcik", "tomasz-wierzbicki"] },
      { name: "TypeScript", endorsements: 39, endorsers: ["tomasz-wierzbicki", "bartek-wojcik"] },
      { name: "CSS", endorsements: 30, endorsers: ["marta-kowalczyk"] },
      { name: "Dostępność cyfrowa", endorsements: 21, endorsers: ["marta-kowalczyk", "kuba-lis"] },
      { name: "Testy end-to-end", endorsements: 14, endorsers: ["bartek-wojcik"] },
    ],
    languages: [
      { name: "Polski", level: "Ojczysty" },
      { name: "Angielski", level: "B2, swobodny" },
    ],
    hometown: "Tarnów",
    interests: ["Rower szosowy", "Gry planszowe", "Arduino", "Podcasty historyczne"],
    lifeEvents: [
      { year: 2026, title: "Pierwszy wyścig kolarski, 120 km", kind: "nowe-hobby" },
      { year: 2024, title: "Własne mieszkanie na Zabłociu", kind: "przeprowadzka" },
      { year: 2022, title: "Islandia samochodem w dwa tygodnie", kind: "podroz" },
      { year: 2019, title: "Obrona inżynierki na AGH", kind: "studia" },
    ],
    photos: [
      { seed: "kinnect-story-desk", alt: "Biurko z dwoma monitorami i klawiaturą mechaniczną", sphere: "praca" },
      { seed: "kinnect-piotr-bike", alt: "Rower szosowy na przełęczy", sphere: "zycie" },
      { seed: "kinnect-piotr-boardgames", alt: "Stół zastawiony grą planszową", sphere: "zycie" },
      { seed: "kinnect-piotr-iceland", alt: "Wodospad na Islandii", sphere: "zycie" },
      { seed: "kinnect-piotr-meetup", alt: "Prezentacja o dostępności na meetupie", sphere: "praca" },
      { seed: "kinnect-piotr-arduino", alt: "Płytka Arduino z kablami na stole", sphere: "zycie" },
    ],
    featuredPostId: "p1",
    friendsCount: 341,
    contactsCount: 420,
  },
};

/* -------------------------------------------------------------------------- */
/* Extra posts for profile timelines                                          */
/* -------------------------------------------------------------------------- */

const extraPosts: Post[] = [
  {
    id: "pp-marta-1",
    authorHandle: "marta-kowalczyk",
    sphere: "praca",
    audience: "publiczny",
    time: "2 tyg.",
    text: "Spisałam case study formularza przelewów: od 40 wywiadów, przez trzy wyrzucone pola, po 33 sekundy oszczędności na każdym przelewie. Najwięcej nauczyły mnie rozmowy z osobami, które robią przelewy raz w miesiącu.",
    event: { kind: "wydarzenie", title: "Case study: formularz przelewu w Fernwave" },
    reactions: { inspirujace: 96, lubie: 140, gratulacje: 22 },
    comments: [
      { authorHandle: "ola-nowak", text: "Świetnie opisane, wysłałam zespołowi.", time: "2 tyg." },
    ],
    commentCount: 27,
    shares: 31,
  },
  {
    id: "pp-marta-2",
    authorHandle: "marta-kowalczyk",
    sphere: "zycie",
    audience: "znajomi",
    time: "3 tyg.",
    text: "Dolina Pięciu Stawów w listopadzie: pusto, zimno i absolutnie warto. Herbata z termosu smakuje tam lepiej niż gdziekolwiek.",
    image: { seed: "kinnect-marta-tatry", alt: "Szlak w Tatrach we mgle" },
    reactions: { kocham: 34, lubie: 51 },
    comments: [],
    commentCount: 5,
    shares: 0,
  },
  {
    id: "pp-tomasz-1",
    authorHandle: "tomasz-wierzbicki",
    sphere: "zycie",
    audience: "znajomi",
    time: "tydzień",
    text: "Bajt odkrył, że klawiatura jest ciepła. Code review dzisiaj zrobi kot.",
    image: { seed: "kinnect-tomasz-cats", alt: "Kot leżący na klawiaturze laptopa" },
    reactions: { haha: 61, kocham: 40 },
    comments: [{ authorHandle: "piotr-zielinski", text: "Zatwierdzam bez uwag.", time: "tydzień" }],
    commentCount: 12,
    shares: 1,
  },
  {
    id: "pp-tomasz-2",
    authorHandle: "tomasz-wierzbicki",
    sphere: "praca",
    audience: "publiczny",
    time: "3 tyg.",
    text: "Kontrakty danych między zespołami to nie biurokracja, tylko umowa, że jutro rano nic się nie rozsypie. Po roku: o 70% mniej incydentów na styku zespołów.",
    reactions: { inspirujace: 88, lubie: 120 },
    comments: [],
    commentCount: 19,
    shares: 14,
  },
  {
    id: "pp-kuba-1",
    authorHandle: "kuba-lis",
    sphere: "praca",
    audience: "publiczny",
    time: "5 dni",
    text: "Mam wolne moce od stycznia. Szukam projektu badawczego na 3 do 6 miesięcy: wywiady, testy, synteza. Fintech, zdrowie albo transport. Polecenia mile widziane.",
    reactions: { wspieram: 44, lubie: 38 },
    comments: [{ authorHandle: "marta-kowalczyk", text: "Polecam Kubę z czystym sumieniem.", time: "5 dni" }],
    commentCount: 9,
    shares: 12,
  },
  {
    id: "pp-kuba-2",
    authorHandle: "kuba-lis",
    sphere: "zycie",
    audience: "znajomi",
    time: "2 tyg.",
    text: "Pierwsze odbitki z nowej ciemni. Wywoływacz pachnie jak liceum.",
    image: { seed: "kinnect-kuba-darkroom", alt: "Odbitki schnące na sznurku w ciemni" },
    reactions: { kocham: 29, lubie: 33 },
    comments: [],
    commentCount: 4,
    shares: 0,
  },
  {
    id: "pp-zofia-1",
    authorHandle: "zofia-mazur",
    sphere: "praca",
    audience: "publiczny",
    time: "2 tyg.",
    text: "Nasza prognoza na listopad pomyliła się o 3,1%. Dla porównania: rok temu było to 11%. Cała zasługa zespołu, który przestał ufać jednemu modelowi.",
    reactions: { gratulacje: 74, inspirujace: 33 },
    comments: [],
    commentCount: 8,
    shares: 6,
  },
  {
    id: "pp-piotr-1",
    authorHandle: "piotr-zielinski",
    sphere: "zycie",
    audience: "znajomi",
    time: "6 dni",
    text: "120 km, 1 400 metrów w górę i jedna guma. Pierwszy wyścig zaliczony, nogi jeszcze nie wiedzą, co się stało.",
    image: { seed: "kinnect-piotr-bike", alt: "Rower szosowy na przełęczy" },
    reactions: { gratulacje: 52, kocham: 18 },
    comments: [{ authorHandle: "julia-sikora", text: "Szacun! Następnym razem jadę kibicować.", time: "6 dni" }],
    commentCount: 7,
    shares: 0,
  },
];

/* -------------------------------------------------------------------------- */
/* Generated fallback for every other user                                    */
/* -------------------------------------------------------------------------- */

type Category = "people" | "marketing" | "management" | "data" | "engineering" | "design" | "student";

function categorize(headline: string): Category {
  const h = headline.toLowerCase();
  if (/rekrut|people|hr/.test(h)) return "people";
  if (/marketing/.test(h)) return "marketing";
  if (/manager|założyciel|head|lead/.test(h)) return "management";
  if (/data|analit/.test(h)) return "data";
  if (/engineer|developer|cto|programist/.test(h)) return "engineering";
  if (/design|ux/.test(h)) return "design";
  return "student";
}

interface CategoryTemplate {
  about: string;
  skills: string[];
  previousRole: { f: string; m: string };
  bullets: string[];
  previousBullets: string[];
  school: string;
  degree: string;
}

const templates: Record<Category, CategoryTemplate> = {
  people: {
    about:
      "Łączę ludzi z zespołami, w których będą się rozwijać. Prowadzę rekrutacje techniczne od pierwszej rozmowy po onboarding i dbam o to, żeby każdy kandydat dostał odpowiedź, także odmowną.",
    skills: ["Rekrutacja techniczna", "Employer branding", "Rozmowy kompetencyjne", "Onboarding", "Negocjacje"],
    previousRole: { f: "Specjalistka ds. rekrutacji", m: "Specjalista ds. rekrutacji" },
    bullets: ["Rekrutacje do zespołów produktowych i inżynierskich", "Proces rekrutacji krótszy o 9 dni"],
    previousBullets: ["Rekrutacje do zespołów sprzedaży i obsługi klienta"],
    school: "Uniwersytet Wrocławski",
    degree: "Licencjat, psychologia",
  },
  marketing: {
    about:
      "Opowiadam o produktach tak, żeby ludzie chcieli o nich rozmawiać przy kawie. Łączę dane z kampanii z rozmowami z klientami i lubię kampanie, które da się podsumować jednym zdaniem.",
    skills: ["Strategia marki", "Kampanie płatne", "Copywriting", "Analityka marketingowa", "Content marketing"],
    previousRole: { f: "Specjalistka ds. marketingu", m: "Specjalista ds. marketingu" },
    bullets: ["Zespół marketingu B2B", "Kampania rebrandingu marki"],
    previousBullets: ["Kanały społecznościowe i newsletter"],
    school: "Uniwersytet Łódzki",
    degree: "Magisterium, zarządzanie",
  },
  management: {
    about:
      "Buduję zespoły, które dowożą bez nadgodzin. Lubię jasne priorytety, krótkie spotkania i retrospektywy, po których coś się naprawdę zmienia.",
    skills: ["Zarządzanie zespołem", "Planowanie produktu", "Rozwój ludzi", "Komunikacja", "Agile"],
    previousRole: { f: "Team leaderka", m: "Team leader" },
    bullets: ["Zespoły produktowe i roadmapa", "Rozwój liderów technicznych"],
    previousBullets: ["Zespół pięciu inżynierów"],
    school: "Politechnika Wrocławska",
    degree: "Magisterium, informatyka",
  },
  data: {
    about:
      "Zamieniam surowe dane w odpowiedzi na pytania biznesu. Najbardziej lubię moment, w którym wykres zmienia czyjąś decyzję.",
    skills: ["SQL", "Python", "Wizualizacja danych", "Statystyka", "Power BI"],
    previousRole: { f: "Młodsza analityczka danych", m: "Młodszy analityk danych" },
    bullets: ["Analizy i dashboardy dla zarządu", "Modele prognoz sprzedaży"],
    previousBullets: ["Automatyzacja raportów sprzedażowych"],
    school: "Uniwersytet Ekonomiczny w Krakowie",
    degree: "Magisterium, analityka gospodarcza",
  },
  engineering: {
    about:
      "Piszę oprogramowanie, które ma działać w poniedziałek rano. Lubię proste rozwiązania, testy i dokumentację, którą ktoś faktycznie czyta.",
    skills: ["TypeScript", "Architektura", "Testy automatyczne", "Chmura", "Code review"],
    previousRole: { f: "Programistka", m: "Programista" },
    bullets: ["Kluczowe usługi produktu", "Jakość i wydajność kodu"],
    previousBullets: ["Nowe funkcje w aplikacji webowej"],
    school: "Politechnika Gdańska",
    degree: "Magisterium, informatyka",
  },
  design: {
    about:
      "Projektuję interfejsy, które nie wymagają instrukcji. Zaczynam od rozmów z użytkownikami, kończę na detalach, które ktoś zauważy dopiero, gdy ich zabraknie.",
    skills: ["Figma", "Projektowanie interakcji", "Badania z użytkownikami", "Prototypowanie", "Design system"],
    previousRole: { f: "Projektantka UI", m: "Projektant UI" },
    bullets: ["Kluczowe ścieżki w produkcie", "Testy użyteczności co sprint"],
    previousBullets: ["Strony i aplikacje dla klientów agencji"],
    school: "Akademia Sztuk Pięknych w Gdańsku",
    degree: "Magisterium, projektowanie graficzne",
  },
  student: {
    about:
      "Studiuję informatykę i szukam pierwszego stażu, na którym dowiozę coś na produkcję. Po zajęciach buduję małe projekty i uczę się chmury.",
    skills: ["JavaScript", "React", "Chmura", "Git", "Algorytmy"],
    previousRole: { f: "Stażystka", m: "Stażysta" },
    bullets: ["Projekty na studiach i w kole naukowym"],
    previousBullets: ["Wdrożenie systemu rezerwacji sal na uczelni"],
    school: "AGH w Krakowie",
    degree: "Inżynier, informatyka (w trakcie)",
  },
};

const hometowns = ["Bielsko-Biała", "Rzeszów", "Olsztyn", "Opole", "Toruń", "Lublin", "Zamość", "Słupsk", "Kielce"];
const interestPool = [
  "Wspinaczka",
  "Gry planszowe",
  "Joga",
  "Bieganie",
  "Gotowanie",
  "Podróże koleją",
  "Kino",
  "Ogród",
  "Pływanie",
  "Fotografia",
  "Książki fantasy",
  "Taniec",
];
const lifeEventPool: Omit<LifeEvent, "year">[] = [
  { title: "Przeprowadzka do nowego mieszkania", kind: "przeprowadzka" },
  { title: "Miesiąc w Portugalii", kind: "podroz" },
  { title: "Pierwszy półmaraton", kind: "nowe-hobby" },
  { title: "W domu zamieszkał pies", kind: "zwierzak" },
  { title: "Kurs gotowania kuchni azjatyckiej", kind: "nowe-hobby" },
  { title: "Rowerem przez Mazury", kind: "podroz" },
  { title: "Ślub w gronie najbliższych", kind: "slub" },
];
const photoPool: { alt: string; sphere: Sphere }[] = [
  { alt: "Widok z okna na dachy miasta", sphere: "zycie" },
  { alt: "Stół z laptopem i notatkami", sphere: "praca" },
  { alt: "Szlak w lesie jesienią", sphere: "zycie" },
  { alt: "Zespół podczas warsztatów", sphere: "praca" },
  { alt: "Kolacja ze znajomymi w ogrodzie", sphere: "zycie" },
  { alt: "Scena meetupu branżowego", sphere: "praca" },
  { alt: "Plaża o zachodzie słońca", sphere: "zycie" },
];
const previousCompanies = ["Lumen Atlas", "Kompas Health", "Wydma Studio", "Pasieka Games", "Szyna Logistics", "Kanwa"];

/** Grammatical gender guessed from the first name, for Polish copy. */
export function genderOf(user: User): "f" | "m" {
  const first = user.name.split(" ")[0] ?? "";
  return first.endsWith("a") ? "f" : "m";
}

function roleFromHeadline(user: User): string {
  if (user.company) {
    const marker = ` w ${user.company}`;
    if (user.headline.includes(marker)) return user.headline.replace(marker, "");
    return user.headline.replace(` ${user.company}`, "");
  }
  return user.headline;
}

function generateProfile(user: User): Profile {
  const rand = seededRandom(user.handle);
  const gender = genderOf(user);
  const category = categorize(user.headline);
  const t = templates[category];
  const others = users.filter((u) => u.handle !== user.handle).map((u) => u.handle);
  const pickEndorsers = (salt: string) => shuffled(others, user.handle + salt).slice(0, 2 + Math.floor(rand() * 2));

  const founder = /założyciel/i.test(user.headline);
  const currentFrom = founder ? 2017 : CURRENT_YEAR - 1 - Math.floor(rand() * 4);
  const previousFrom = currentFrom - 2 - Math.floor(rand() * 3);
  const previousCompany =
    shuffled(previousCompanies.filter((c) => c !== user.company), user.handle)[0] ?? "Lumen Atlas";

  const experience: Experience[] = [];
  if (user.company) {
    experience.push({
      role: roleFromHeadline(user),
      company: user.company,
      companyHue: companyHue(user.company, user.hue),
      period: { from: currentFrom },
      place: user.city,
      description: t.bullets,
    });
    experience.push({
      role: t.previousRole[gender],
      company: previousCompany,
      companyHue: companyHue(previousCompany),
      period: { from: previousFrom, to: currentFrom },
      place: user.city,
      description: t.previousBullets,
    });
  } else {
    experience.push({
      role: t.previousRole[gender],
      company: previousCompany,
      companyHue: companyHue(previousCompany),
      period: { from: CURRENT_YEAR - 1, to: CURRENT_YEAR - 1 },
      place: user.city,
      description: t.previousBullets,
    });
  }

  const studyEnd = category === "student" ? CURRENT_YEAR + 1 : previousFrom;
  const interests = shuffled(interestPool, user.handle + "i").slice(0, 4);
  const lifeEvents = shuffled(lifeEventPool, user.handle + "e")
    .slice(0, 3)
    .map((event, i) => ({ ...event, year: CURRENT_YEAR - i * 2 - Math.floor(rand() * 2) }));

  return {
    handle: user.handle,
    gender,
    about: t.about,
    experience,
    education: [
      {
        school: t.school,
        degree: t.degree,
        period: { from: studyEnd - 4, to: studyEnd },
        hue: (user.hue + 140) % 360,
      },
    ],
    skills: t.skills.map((name, i) => ({
      name,
      endorsements: Math.max(2, Math.round((40 - i * 7) * (0.5 + rand()))),
      endorsers: pickEndorsers(name),
    })),
    languages: [
      { name: "Polski", level: "Ojczysty" },
      { name: "Angielski", level: rand() > 0.5 ? "C1, biegły" : "B2, swobodny" },
      ...(rand() > 0.5 ? [{ name: "Niemiecki", level: "A2, podstawowy" }] : []),
    ],
    hometown: hometowns[Math.floor(rand() * hometowns.length)]!,
    interests,
    lifeEvents,
    photos: photoPool.map((photo, i) => ({ ...photo, seed: `kinnect-${user.handle}-${i + 1}` })),
    friendsCount: 80 + Math.floor(rand() * 400),
    contactsCount: 150 + Math.floor(rand() * 900),
  };
}

/* -------------------------------------------------------------------------- */
/* Public API                                                                 */
/* -------------------------------------------------------------------------- */

export function findUser(handle: string): User | undefined {
  return users.find((u) => u.handle === handle);
}

export function getProfile(user: User): Profile {
  return richProfiles[user.handle] ?? generateProfile(user);
}

/** All posts by a person (shared feed posts plus profile-only ones), pinned first. */
export function getProfilePosts(handle: string, featuredPostId?: string): Post[] {
  const all = [...posts, ...extraPosts].filter((p) => p.authorHandle === handle);
  if (!featuredPostId) return all;
  const pinned = all.find((p) => p.id === featuredPostId);
  return pinned ? [pinned, ...all.filter((p) => p !== pinned)] : all;
}

/** Ties of a person from the signed-in user's point of view. */
export function isFriend(user: User) {
  return user.relation === "znajomy" || user.relation === "oba";
}
export function isContact(user: User) {
  return user.relation === "kontakt" || user.relation === "oba";
}

/**
 * The "Ludzie" lists for a profile. For the signed-in user these are the real
 * ties from data.ts; for anyone else they are simulated deterministically:
 * friends lean towards the same city, contacts towards the same company.
 */
export function getPeople(user: User): { friends: User[]; contacts: User[] } {
  if (user.handle === ME) {
    const others = users.filter((u) => u.handle !== ME);
    return { friends: others.filter(isFriend), contacts: others.filter(isContact) };
  }

  const me = users.find((u) => u.handle === ME)!;
  const others = users.filter((u) => u.handle !== user.handle && u.handle !== ME);
  const rand = seededRandom(user.handle + "people");
  const score = (bonus: boolean) => (bonus ? 2 : 0) + rand() * 2.5;

  const friends = others
    .map((u) => ({ u, s: score(u.city === user.city) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 5)
    .map(({ u }) => u);
  const contacts = others
    .map((u) => ({ u, s: score(!!user.company && u.company === user.company) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 5)
    .map(({ u }) => u);

  // Keep the lists consistent with how this person is tied to the signed-in user.
  if (isFriend(user)) friends.unshift(me);
  if (isContact(user)) contacts.unshift(me);
  return { friends, contacts };
}

/** A few people the signed-in user shares with this person, for the avatar stack. */
export function getMutualPeople(user: User): User[] {
  if (user.handle === ME) return [];
  const { friends, contacts } = getPeople(user);
  const seen = new Set<string>();
  return [...friends, ...contacts]
    .filter((u) => u.handle !== ME && u.relation !== "brak")
    .filter((u) => (seen.has(u.handle) ? false : (seen.add(u.handle), true)))
    .slice(0, 3);
}

/* -------------------------------------------------------------------------- */
/* Polish formatting helpers                                                  */
/* -------------------------------------------------------------------------- */

/** Picks the Polish plural form: [1, 2-4, 5+]. */
export function plural(n: number, forms: [string, string, string]): string {
  if (n === 1) return forms[0];
  const lastTwo = n % 100;
  const last = n % 10;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return forms[1];
  return forms[2];
}

export function yearsLabel(years: number): string {
  if (years < 1) return "mniej niż rok";
  return `${years} ${plural(years, ["rok", "lata", "lat"])}`;
}

export function formatPeriod(period: { from: number; to?: number }): string {
  if (period.to === undefined) return `${period.from}–obecnie`;
  if (period.to === period.from) return `${period.from}`;
  return `${period.from}–${period.to}`;
}
