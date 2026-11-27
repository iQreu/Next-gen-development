import type { Group, Post } from "./types";
import { groups, posts } from "./data";

/** An upcoming meetup announced inside a group. */
export interface GroupEvent {
  id: string;
  title: string;
  /** ISO date for the <time> element. */
  date: string;
  day: string;
  month: string;
  weekday: string;
  time: string;
  place: string;
  going: number;
}

export interface GroupDetails {
  /** Handles of moderators, first one is shown as the main contact. */
  admins: string[];
  /** Known members (people from users) shown in the side panel and the avatar stack. */
  memberHandles: string[];
  rules: string[];
  events: GroupEvent[];
}

export const groupDetails: Record<string, GroupDetails> = {
  "design-krakow": {
    admins: ["piotr-zielinski"],
    memberHandles: ["piotr-zielinski", "bartek-wojcik", "kuba-lis", "marta-kowalczyk", "adam-krol"],
    rules: [
      "Oferty pracy publikujemy tylko z widełkami wynagrodzenia.",
      "Portfolio do oceny wrzucamy w cotygodniowym wątku, nie w osobnych postach.",
      "Krytykujemy projekty, nie ludzi.",
      "Bez reklam kursów i webinarów.",
    ],
    events: [
      {
        id: "e-dk-1",
        title: "Portfolio review na żywo",
        date: "2026-12-03T18:30",
        day: "3",
        month: "gru",
        weekday: "czwartek",
        time: "18:30",
        place: "Hub Zabłocie, Kraków",
        going: 46,
      },
      {
        id: "e-dk-2",
        title: "Dostępne formularze: warsztat",
        date: "2026-12-12T10:00",
        day: "12",
        month: "gru",
        weekday: "sobota",
        time: "10:00",
        place: "Online",
        going: 128,
      },
    ],
  },
  "wspinanie-podgorze": {
    admins: ["julia-sikora"],
    memberHandles: ["julia-sikora", "kuba-lis", "piotr-zielinski", "marta-kowalczyk"],
    rules: [
      "Partnera do asekuracji szukamy w cotygodniowym wątku.",
      "Pożyczony sprzęt oddajemy czysty i suchy.",
      "Wyjścia w skały ogłaszamy co najmniej dwa dni wcześniej.",
      "Zdjęcia innych osób publikujemy tylko za ich zgodą.",
    ],
    events: [
      {
        id: "e-wp-1",
        title: "Czwartkowa ścianka",
        date: "2026-12-03T18:00",
        day: "3",
        month: "gru",
        weekday: "czwartek",
        time: "18:00",
        place: "Ścianka na Zabłociu",
        going: 14,
      },
      {
        id: "e-wp-2",
        title: "Dolinka Będkowska, jeśli pogoda pozwoli",
        date: "2026-12-12T09:00",
        day: "12",
        month: "gru",
        weekday: "sobota",
        time: "9:00",
        place: "Parking pod Sokolicą",
        going: 8,
      },
    ],
  },
  "frontend-pl": {
    admins: ["tomasz-wierzbicki"],
    memberHandles: ["tomasz-wierzbicki", "piotr-zielinski", "adam-krol", "bartek-wojcik"],
    rules: [
      "Pytając o błąd, dołącz kod i treść komunikatu.",
      "Bez sporów o to, który framework jest lepszy.",
      "Oferty pracy tylko z widełkami i trybem pracy.",
    ],
    events: [
      {
        id: "e-fp-1",
        title: "Frontend PL online: wydajność w praktyce",
        date: "2026-12-10T18:00",
        day: "10",
        month: "gru",
        weekday: "czwartek",
        time: "18:00",
        place: "Online",
        going: 412,
      },
    ],
  },
  "ceramika-od-zera": {
    admins: ["natalia-wrobel"],
    memberHandles: ["natalia-wrobel", "julia-sikora", "marta-kowalczyk"],
    rules: [
      "Pokazujemy każdy efekt, także ten nieudany.",
      "Komentujemy życzliwie i konkretnie.",
      "Polecamy pracownie bez linków afiliacyjnych.",
    ],
    events: [
      {
        id: "e-co-1",
        title: "Wspólne toczenie w pracowni na Kazimierzu",
        date: "2026-12-06T11:00",
        day: "6",
        month: "gru",
        weekday: "niedziela",
        time: "11:00",
        place: "Pracownia Glina, Kraków",
        going: 11,
      },
      {
        id: "e-co-2",
        title: "Wypał raku w ogrodzie",
        date: "2026-12-19T10:00",
        day: "19",
        month: "gru",
        weekday: "sobota",
        time: "10:00",
        place: "Ogród przy ul. Krakusa",
        going: 23,
      },
    ],
  },
  "kobiety-w-danych": {
    admins: ["zofia-mazur"],
    memberHandles: ["zofia-mazur", "julia-sikora", "ewa-dabrowska", "ola-nowak"],
    rules: [
      "Pytania o karierę są mile widziane, także anonimowe przez administratorki.",
      "Udostępniając materiały, podajemy źródło.",
      "Ogłoszenia rekrutacyjne tylko z widełkami wynagrodzenia.",
    ],
    events: [
      {
        id: "e-kd-1",
        title: "Mentoring: spotkanie otwierające edycję",
        date: "2027-01-14T18:00",
        day: "14",
        month: "sty",
        weekday: "czwartek",
        time: "18:00",
        place: "Online",
        going: 96,
      },
    ],
  },
  "planszowki-krakow": {
    admins: ["adam-krol"],
    memberHandles: ["adam-krol", "piotr-zielinski", "julia-sikora"],
    rules: [
      "Na granie zapisujemy się w komentarzach pod ogłoszeniem.",
      "Udział odwołujemy najpóźniej dzień wcześniej.",
      "Wymiana gier tylko w wątku wymiany.",
    ],
    events: [
      {
        id: "e-pk-1",
        title: "Piątkowe granie",
        date: "2026-12-04T19:00",
        day: "4",
        month: "gru",
        weekday: "piątek",
        time: "19:00",
        place: "Kawiarnia na Kazimierzu",
        going: 18,
      },
    ],
  },
};

/** Posts published inside groups (shown on /grupy/[slug]). */
export const groupPosts: Post[] = [
  // Design w Krakowie
  {
    id: "g-dk-1",
    groupSlug: "design-krakow",
    authorHandle: "piotr-zielinski",
    sphere: "praca",
    audience: "publiczny",
    time: "1 godz.",
    text: "Wrzucam nagrania z listopadowego meetupu: trzy prezentacje o dostępności formularzy i jedna o tym, jak przekonać PM-a do testów z czytnikiem ekranu. Slajdy w komentarzu.",
    reactions: { lubie: 64, inspirujace: 22 },
    comments: [
      {
        authorHandle: "kuba-lis",
        text: "Prezentacja o czytnikach ekranu była najlepsza tego wieczoru.",
        time: "40 min",
      },
    ],
    commentCount: 9,
    shares: 6,
  },
  {
    id: "g-dk-2",
    groupSlug: "design-krakow",
    authorHandle: "bartek-wojcik",
    sphere: "praca",
    audience: "publiczny",
    time: "5 godz.",
    text: "Fernwave otwiera staż na lato 2027: frontend albo platforma, 6 500 zł brutto, mentor przez całe trzy miesiące. Projektanci też mogą aplikować, jeśli chcą pisać kod.",
    event: { kind: "wydarzenie", title: "Staż w Fernwave, lato 2027" },
    reactions: { lubie: 41, wspieram: 9 },
    comments: [],
    commentCount: 4,
    shares: 12,
  },
  {
    id: "g-dk-3",
    groupSlug: "design-krakow",
    authorHandle: "kuba-lis",
    sphere: "praca",
    audience: "publiczny",
    time: "wczoraj",
    text: "Szukam pięciu osób na 30-minutowe wywiady o narzędziach do badań z użytkownikami. W zamian kawa na Kazimierzu albo karta podarunkowa do księgarni.",
    reactions: { lubie: 18, wspieram: 7 },
    comments: [
      {
        authorHandle: "marta-kowalczyk",
        text: "Zgłaszam się, mam sporo do powiedzenia o notatkach z wywiadów.",
        time: "wczoraj",
      },
    ],
    commentCount: 6,
    shares: 2,
  },
  {
    id: "g-dk-4",
    groupSlug: "design-krakow",
    authorHandle: "marta-kowalczyk",
    sphere: "praca",
    audience: "publiczny",
    time: "3 dni",
    text: "Dziękuję za czwartkowe portfolio review. Najcenniejsza uwaga, jaką dostałam: pokazujcie też decyzje, których nie podjęliście, i wyjaśnijcie dlaczego.",
    reactions: { inspirujace: 57, lubie: 38 },
    comments: [],
    commentCount: 11,
    shares: 5,
  },

  // Wspinanie Podgórze
  {
    id: "g-wp-1",
    groupSlug: "wspinanie-podgorze",
    authorHandle: "julia-sikora",
    sphere: "zycie",
    audience: "znajomi",
    time: "2 godz.",
    text: "Czwartek 18:00 na Zabłociu. Mam dwa wolne miejsca w samochodzie z Ruczaju, kto się pisze?",
    reactions: { lubie: 12 },
    comments: [
      { authorHandle: "kuba-lis", text: "Ja, jeśli zmieszczę crash pada.", time: "1 godz." },
    ],
    commentCount: 5,
    shares: 0,
  },
  {
    id: "g-wp-2",
    groupSlug: "wspinanie-podgorze",
    authorHandle: "kuba-lis",
    sphere: "zycie",
    audience: "znajomi",
    time: "wczoraj",
    text: "Zdjęcia z ostatniej soboty w Dolinkach. Skała zimna, ale tarcie idealne.",
    image: { seed: "kinnect-group-crag", alt: "Wapienna skała w lesie z liną zawieszoną na przelotach" },
    reactions: { kocham: 26, lubie: 19 },
    comments: [],
    commentCount: 3,
    shares: 1,
  },
  {
    id: "g-wp-3",
    groupSlug: "wspinanie-podgorze",
    authorHandle: "piotr-zielinski",
    sphere: "zycie",
    audience: "znajomi",
    time: "2 dni",
    text: "Oddam za darmo starą linę 60 m. Do prowadzenia już się nie nadaje, ale na wędkę na ściance spokojnie. Odbiór na Podgórzu.",
    reactions: { lubie: 9, wspieram: 4 },
    comments: [],
    commentCount: 2,
    shares: 0,
  },

  // Ceramika od zera
  {
    id: "g-co-1",
    groupSlug: "ceramika-od-zera",
    authorHandle: "natalia-wrobel",
    sphere: "zycie",
    audience: "publiczny",
    time: "3 godz.",
    text: "Pierwsze szkliwienie za mną. Miało być błękitne, wyszło zielone jak butelka. I tak zostawiam.",
    image: { seed: "kinnect-group-glaze", alt: "Ceramiczna miska z zielonym, nierównym szkliwem" },
    reactions: { kocham: 34, haha: 8 },
    comments: [],
    commentCount: 7,
    shares: 0,
  },
  {
    id: "g-co-2",
    groupSlug: "ceramika-od-zera",
    authorHandle: "marta-kowalczyk",
    sphere: "zycie",
    audience: "publiczny",
    time: "wczoraj",
    text: "Pytanie do bardziej doświadczonych: jak zapobiegacie pękaniu dna przy suszeniu? Trzeci talerz poszedł do kosza.",
    reactions: { wspieram: 14, lubie: 6 },
    comments: [
      {
        authorHandle: "natalia-wrobel",
        text: "Susz pod folią i odwracaj do góry dnem, gdy brzegi stwardnieją.",
        time: "wczoraj",
      },
    ],
    commentCount: 13,
    shares: 1,
  },
  {
    id: "g-co-3",
    groupSlug: "ceramika-od-zera",
    authorHandle: "julia-sikora",
    sphere: "zycie",
    audience: "publiczny",
    time: "4 dni",
    text: "Koło garncarskie przestało mnie nienawidzić. 40 minut i jedna miseczka, ale za to jaka.",
    reactions: { gratulacje: 21, kocham: 10 },
    comments: [],
    commentCount: 4,
    shares: 0,
  },

  // Public groups the user has not joined yet (readable before joining)
  {
    id: "g-fp-1",
    groupSlug: "frontend-pl",
    authorHandle: "tomasz-wierzbicki",
    sphere: "praca",
    audience: "publiczny",
    time: "30 min",
    text: "Ktoś już przeniósł duży projekt na React Compiler? U nas zniknęło około 300 ręcznych useMemo, a profil renderów wygląda lepiej niż przed zmianą.",
    reactions: { lubie: 88, inspirujace: 15 },
    comments: [],
    commentCount: 37,
    shares: 9,
  },
  {
    id: "g-fp-2",
    groupSlug: "frontend-pl",
    authorHandle: "adam-krol",
    sphere: "praca",
    audience: "publiczny",
    time: "6 godz.",
    text: "Student szuka opinii o portfolio: trzy projekty, jeden działa na produkcji u lokalnej piekarni. Link w komentarzu.",
    reactions: { wspieram: 24, lubie: 17 },
    comments: [],
    commentCount: 12,
    shares: 1,
  },
  {
    id: "g-kd-1",
    groupSlug: "kobiety-w-danych",
    authorHandle: "zofia-mazur",
    sphere: "praca",
    audience: "publiczny",
    time: "4 godz.",
    text: "Ruszają zapisy do styczniowej edycji mentoringu: 20 par, trzy miesiące, spotkania co dwa tygodnie. Szukamy też mentorek z energetyki.",
    reactions: { wspieram: 61, lubie: 40 },
    comments: [],
    commentCount: 19,
    shares: 27,
  },
  {
    id: "g-kd-2",
    groupSlug: "kobiety-w-danych",
    authorHandle: "julia-sikora",
    sphere: "praca",
    audience: "publiczny",
    time: "2 dni",
    text: "Moje pierwsze wystąpienie na konferencji: 15 minut o prognozach produkcji z farm wiatrowych. Stres był, slajdy przeżyły.",
    reactions: { gratulacje: 73, inspirujace: 12 },
    comments: [],
    commentCount: 14,
    shares: 3,
  },
  {
    id: "g-pk-1",
    groupSlug: "planszowki-krakow",
    authorHandle: "piotr-zielinski",
    sphere: "zycie",
    audience: "publiczny",
    time: "1 godz.",
    text: "Piątek 19:00, kawiarnia na Kazimierzu. Zostały dwa miejsca na kampanię fantasy, która potrwa do lutego.",
    reactions: { lubie: 15 },
    comments: [],
    commentCount: 6,
    shares: 0,
  },
  {
    id: "g-pk-2",
    groupSlug: "planszowki-krakow",
    authorHandle: "adam-krol",
    sphere: "zycie",
    audience: "publiczny",
    time: "wczoraj",
    text: "Wymienię grę o budowaniu kolei na coś kooperacyjnego. Stan idealny, rozegrana raz.",
    reactions: { lubie: 7, haha: 2 },
    comments: [],
    commentCount: 3,
    shares: 0,
  },
];

const groupIndex = new Map(groups.map((g) => [g.slug, g]));

export function findGroup(slug: string): Group | undefined {
  return groupIndex.get(slug);
}

export function getGroupDetails(slug: string): GroupDetails {
  return groupDetails[slug] ?? { admins: [], memberHandles: [], rules: [], events: [] };
}

export function getGroupPosts(slug: string): Post[] {
  return groupPosts.filter((p) => p.groupSlug === slug);
}

/** Upcoming events the user will see: from joined groups plus event posts from friends. */
export function upcomingEventCount(joinedSlugs: string[]): number {
  const fromGroups = joinedSlugs.reduce(
    (sum, slug) => sum + getGroupDetails(slug).events.length,
    0,
  );
  const fromPosts = posts.filter(
    (p) => p.event?.kind === "wydarzenie" && p.sphere === "zycie",
  ).length;
  return fromGroups + fromPosts;
}

/**
 * Polish plural form picker.
 * plural(1, "członek", "członków", "członków"), plural(3, "kontakt", "kontakty", "kontaktów").
 */
export function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

const decimal = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("pl-PL");

/** Compact Polish number: 612, 4,8 tys., 28,4 tys., 1,2 mln. */
export function formatCount(n: number): string {
  if (n >= 1_000_000) return `${decimal.format(n / 1_000_000)} mln`;
  if (n >= 1000) return `${decimal.format(n / 1000)} tys.`;
  return whole.format(n);
}

/** "28,4 tys. członków", "612 członków", "1 członek". */
export function formatMembers(n: number): string {
  if (n >= 1000) return `${formatCount(n)} członków`;
  return `${formatCount(n)} ${plural(n, "członek", "członków", "członków")}`;
}
