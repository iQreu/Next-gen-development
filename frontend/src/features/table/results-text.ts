import type { SearchSource } from "../../lib/api.ts";
import { RESULT_FORMS, countLabel } from "../../lib/format.ts";

/**
 * Where the results as a whole came from. Pages after the first are usually
 * served from the database even when the query has just been fetched from NASA,
 * so the first page decides.
 */
export function overallSource(pages: readonly { page: number; source: SearchSource }[]): SearchSource | null {
  if (pages.length === 0) return null;
  if (pages.some(({ source }) => source === "database-fallback")) return "database-fallback";
  const first = pages.reduce((a, b) => (b.page < a.page ? b : a)).source;
  if (first === "database" && pages.some(({ source }) => source === "database+nasa" || source === "nasa")) {
    return "database+nasa";
  }
  return first;
}

const ORIGIN: Record<SearchSource, string> = {
  nasa: "z NASA",
  database: "z bazy danych",
  "database+nasa": "z bazy danych i z NASA",
  "database-fallback": "z bazy danych, bo NASA nie odpowiada",
};

/** "318 wyników, z bazy danych" */
export function resultsLabel(total: number, source: SearchSource | null): string {
  const count = countLabel(total, RESULT_FORMS);
  return source ? `${count}, ${ORIGIN[source]}` : count;
}

/**
 * NASA describes its archive in English. For the Polish words people are most
 * likely to try, the English one to search for instead.
 */
const ENGLISH: Record<string, string> = {
  asteroida: "asteroid",
  astronauta: "astronaut",
  astronauci: "astronauts",
  "czarna dziura": "black hole",
  "droga mleczna": "milky way",
  galaktyka: "galaxy",
  galaktyki: "galaxy",
  gwiazda: "star",
  gwiazdy: "stars",
  huragan: "hurricane",
  jowisz: "jupiter",
  kometa: "comet",
  księżyc: "moon",
  lądowanie: "landing",
  łazik: "rover",
  merkury: "mercury",
  mgławica: "nebula",
  mgławice: "nebula",
  pierścienie: "rings",
  planeta: "planet",
  planety: "planets",
  rakieta: "rocket",
  słońce: "sun",
  "stacja kosmiczna": "space station",
  supernowa: "supernova",
  teleskop: "telescope",
  wahadłowiec: "space shuttle",
  wenus: "venus",
  wulkan: "volcano",
  zaćmienie: "eclipse",
  "zaćmienie słońca": "solar eclipse",
  "zaćmienie księżyca": "lunar eclipse",
  ziemia: "earth",
  zorza: "aurora",
};

export function englishFor(query: string): string | null {
  return ENGLISH[query.trim().toLocaleLowerCase("pl").replace(/\s+/g, " ")] ?? null;
}
