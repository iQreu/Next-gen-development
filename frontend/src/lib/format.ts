import type { ImageSource, SearchSource } from "./api";

const dateFormatter = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const dateTimeFormatter = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

const numberFormatter = new Intl.NumberFormat("pl-PL");

function parse(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(iso: string | null | undefined): string | null {
  const date = parse(iso);
  return date ? dateFormatter.format(date) : null;
}

export function formatDateTime(iso: string | null | undefined): string | null {
  const date = parse(iso);
  return date ? `${dateTimeFormatter.format(date)} UTC` : null;
}

export function formatYear(iso: string | null | undefined): string | null {
  const date = parse(iso);
  return date ? String(date.getUTCFullYear()) : null;
}

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

/** Polish plural forms: [one, few (2-4), many]. */
export function plural(count: number, forms: readonly [string, string, string]): string {
  const abs = Math.abs(count);
  if (abs === 1) return forms[0];
  const lastTwo = abs % 100;
  const last = abs % 10;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return forms[1];
  return forms[2];
}

export function countLabel(count: number, forms: readonly [string, string, string]): string {
  return `${formatNumber(count)} ${plural(count, forms)}`;
}

export const IMAGE_FORMS = ["zdjęcie", "zdjęcia", "zdjęć"] as const;
export const RESULT_FORMS = ["wynik", "wyniki", "wyników"] as const;
export const COLLECTION_FORMS = ["kolekcja", "kolekcje", "kolekcji"] as const;

export const IMAGE_SOURCE_LABELS: Record<ImageSource, string> = {
  nasa_images: "Archiwum zdjęć NASA",
  apod: "Zdjęcie dnia (APOD)",
  user: "Twój wpis",
};

export const IMAGE_SOURCE_SHORT: Record<ImageSource, string> = {
  nasa_images: "NASA",
  apod: "APOD",
  user: "Twój wpis",
};

export const SEARCH_SOURCE_LABELS: Record<SearchSource, string> = {
  nasa: "NASA",
  database: "baza danych",
  "database+nasa": "baza danych + NASA",
  "database-fallback": "baza danych (awaryjnie)",
};

export const SEARCH_SOURCE_NOTES: Record<SearchSource, string> = {
  nasa: "Pierwsze takie zapytanie: wyniki pobrano z NASA i zapisano w bazie.",
  database: "To zapytanie już padło, więc wyniki pochodzą z bazy danych.",
  "database+nasa": "Wyniki z bazy, uzupełnione kolejną porcją z NASA.",
  "database-fallback":
    "NASA nie odpowiada. Pokazano pasujące zdjęcia zapisane wcześniej w bazie.",
};

/** NASA descriptions sometimes contain HTML; show them as plain text. */
export function plainText(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
