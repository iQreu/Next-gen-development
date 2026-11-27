import { getUser, jobs, me } from "./data";
import type { Job, Relation, WorkMode } from "./types";

/** Someone the current user knows at a hiring company. */
export interface KnownPerson {
  handle: string;
  name: string;
  firstName: string;
  headline: string;
  hue: number;
  online: boolean;
  relation: Exclude<Relation, "brak">;
}

export interface CompanyInfo {
  about: string;
  industry: string;
  size: string;
  website: string;
}

/** A job enriched with everything the jobs view needs, resolved on the server. */
export interface JobListing extends Job {
  /** Skills the role asks for, compared with the user's profile. */
  skills: string[];
  /** Rough age of the offer in hours, used for ordering. */
  postedHours: number;
  /** Only people with a real tie (friend, connection or both). */
  people: KnownPerson[];
  companyInfo: CompanyInfo;
}

export const workModeLabels: Record<WorkMode, string> = {
  zdalnie: "Zdalnie",
  hybrydowo: "Hybrydowo",
  stacjonarnie: "Stacjonarnie",
};

export const levelLabels: Record<Job["level"], string> = {
  junior: "Junior",
  mid: "Mid",
  senior: "Senior",
  lead: "Lead",
};

/** Skills on the demo user's profile (kept local to the jobs view). */
export const mySkills = ["Figma", "Badania", "Design system", "Prototypowanie"];

/** Contact details prefilled in the apply flow. */
export const applicant = {
  name: me.name,
  email: "marta.kowalczyk@example.com",
  phone: "+48 512 345 678",
  cvFile: "Marta_Kowalczyk_CV.pdf",
  cvMeta: "Dodane 14 października, 238 KB",
};

const companies: Record<string, CompanyInfo> = {
  "Ostro Labs": {
    about: "Ostro Labs buduje narzędzia, w których zespoły danych planują, testują i wdrażają modele.",
    industry: "Oprogramowanie dla firm",
    size: "180 osób",
    website: "https://example.com/ostro-labs/kariera",
  },
  "Brzask Energia": {
    about: "Brzask Energia zarządza farmami wiatrowymi i fotowoltaiką w zachodniej Polsce.",
    industry: "Energia odnawialna",
    size: "420 osób",
    website: "https://example.com/brzask/kariera",
  },
  Kanwa: {
    about: "Kanwa to studio, które projektuje i koduje strony oraz sklepy dla marek z Europy.",
    industry: "Studio interaktywne",
    size: "45 osób",
    website: "https://example.com/kanwa/kariera",
  },
  Fernwave: {
    about: "Fernwave tworzy bankowość mobilną dla małych firm i freelancerów.",
    industry: "Fintech",
    size: "600 osób",
    website: "https://example.com/fernwave/kariera",
  },
  "Szyna Logistics": {
    about: "Szyna Logistics łączy nadawców z przewoźnikami kolejowymi i drogowymi w całej Polsce.",
    industry: "Logistyka",
    size: "1 200 osób",
    website: "https://example.com/szyna/kariera",
  },
  "Pasieka Health": {
    about: "Pasieka Health robi aplikację do opieki nad pacjentami przewlekle chorymi.",
    industry: "Zdrowie cyfrowe",
    size: "90 osób",
    website: "https://example.com/pasieka/kariera",
  },
  "Wydma Studio": {
    about: "Wydma Studio projektuje aplikacje dla turystyki i kultury na Pomorzu.",
    industry: "Studio produktowe",
    size: "25 osób",
    website: "https://example.com/wydma/kariera",
  },
};

/** Extra fields for the shared jobs from data.ts. */
const baseExtras: Record<string, { skills: string[]; postedHours: number }> = {
  j1: { skills: ["Figma", "Design system", "Badania", "Warsztaty"], postedHours: 48 },
  j2: { skills: ["Python", "Airflow", "SQL"], postedHours: 4 },
  j3: { skills: ["React", "TypeScript", "Animacje"], postedHours: 168 },
  j4: { skills: ["React", "TypeScript", "Prototypowanie"], postedHours: 72 },
  j5: { skills: ["Zarządzanie", "Java", "Płatności"], postedHours: 120 },
};

type ExtraJob = Job & { skills: string[]; postedHours: number };

const extraJobs: ExtraJob[] = [
  {
    id: "j6",
    title: "Lead product designer",
    company: "Kanwa",
    companyHue: 45,
    city: "Wrocław",
    workMode: "zdalnie",
    salary: "24–30 tys. zł netto (B2B)",
    posted: "wczoraj",
    postedHours: 22,
    applicants: 29,
    level: "lead",
    peopleThere: ["ola-nowak", "michal-jasinski"],
    tags: ["Figma", "Prowadzenie zespołu", "Design system"],
    skills: ["Figma", "Design system", "Prowadzenie zespołu", "Badania"],
    summary:
      "Budujesz od zera zespół projektowy w studiu i odpowiadasz za jakość projektów dla klientów.",
    responsibilities: [
      "Prowadzisz trzyosobowy zespół projektantów",
      "Ustalasz standardy pracy i przeglądów projektów",
      "Rozmawiasz z klientami na etapie ofertowania",
    ],
    easyApply: true,
  },
  {
    id: "j7",
    title: "Product designer, aplikacja mobilna",
    company: "Pasieka Health",
    companyHue: 95,
    city: "Kraków",
    workMode: "hybrydowo",
    salary: "15–20 tys. zł brutto",
    posted: "3 dni temu",
    postedHours: 70,
    applicants: 51,
    level: "mid",
    peopleThere: [],
    tags: ["Figma", "Dostępność", "Mobile"],
    skills: ["Figma", "Prototypowanie", "Dostępność", "Badania"],
    summary:
      "Projektujesz aplikację, z której pacjenci codziennie raportują samopoczucie i przyjmowane leki.",
    responsibilities: [
      "Projektujesz nowe ścieżki w aplikacji na iOS i Androida",
      "Testujesz prototypy z pacjentami i lekarzami",
      "Dbasz o zgodność z WCAG razem z zespołem QA",
    ],
    easyApply: true,
  },
  {
    id: "j8",
    title: "Design system engineer",
    company: "Ostro Labs",
    companyHue: 220,
    city: "Warszawa",
    workMode: "zdalnie",
    salary: "20–26 tys. zł netto (B2B)",
    posted: "6 godz. temu",
    postedHours: 6,
    applicants: 9,
    level: "senior",
    peopleThere: ["tomasz-wierzbicki"],
    tags: ["React", "Design system", "Dostępność"],
    skills: ["React", "Design system", "Dostępność", "TypeScript"],
    summary:
      "Rozwijasz bibliotekę komponentów, z której korzysta pięć zespołów produktowych.",
    responsibilities: [
      "Projektujesz API komponentów razem z projektantami",
      "Piszesz dokumentację i przykłady użycia",
      "Mierzysz adopcję i usuwasz przestarzałe komponenty",
    ],
    easyApply: true,
  },
  {
    id: "j9",
    title: "UX researcher",
    company: "Brzask Energia",
    companyHue: 270,
    city: "Kraków",
    workMode: "hybrydowo",
    salary: "13–17 tys. zł brutto",
    posted: "4 dni temu",
    postedHours: 96,
    applicants: 44,
    level: "mid",
    peopleThere: ["julia-sikora"],
    tags: ["Badania", "Wywiady", "Analiza danych"],
    skills: ["Badania", "Wywiady", "Analiza danych"],
    summary:
      "Badasz, jak operatorzy farm i klienci biznesowi korzystają z naszych paneli monitoringu.",
    responsibilities: [
      "Planujesz i prowadzisz badania jakościowe",
      "Łączysz wnioski z danymi z produktu",
      "Prezentujesz rekomendacje zespołom produktowym",
    ],
    easyApply: false,
  },
  {
    id: "j10",
    title: "Junior UI designer",
    company: "Wydma Studio",
    companyHue: 200,
    city: "Gdańsk",
    workMode: "stacjonarnie",
    salary: "7–9 tys. zł brutto",
    posted: "2 tygodnie temu",
    postedHours: 336,
    applicants: 187,
    level: "junior",
    peopleThere: [],
    tags: ["Figma", "Ilustracja", "Prototypowanie"],
    skills: ["Figma", "Prototypowanie", "Ilustracja"],
    summary:
      "Projektujesz ekrany i ilustracje do aplikacji dla muzeów i szlaków turystycznych.",
    responsibilities: [
      "Przygotowujesz makiety i warianty ekranów",
      "Tworzysz ilustracje i ikony do aplikacji",
      "Uczysz się od seniorów w codziennych przeglądach",
    ],
    easyApply: true,
  },
];

function toKnownPeople(handles: string[]): KnownPerson[] {
  return handles
    .map(getUser)
    .filter((u): u is typeof u & { relation: KnownPerson["relation"] } => u.relation !== "brak")
    .map((u) => ({
      handle: u.handle,
      name: u.name,
      firstName: u.name.split(" ")[0] ?? u.name,
      headline: u.headline,
      hue: u.hue,
      online: u.online,
      relation: u.relation,
    }));
}

const fallbackCompany: CompanyInfo = {
  about: "",
  industry: "",
  size: "",
  website: "https://example.com/kariera",
};

/** All offers shown on /praca, freshest first. */
export const jobListings: JobListing[] = [
  ...jobs.map((job) => ({
    ...job,
    ...(baseExtras[job.id] ?? { skills: job.tags, postedHours: 999 }),
  })),
  ...extraJobs,
]
  .map((job) => ({
    ...job,
    people: toKnownPeople(job.peopleThere),
    companyInfo: companies[job.company] ?? fallbackCompany,
  }))
  .sort((a, b) => a.postedHours - b.postedHours);
