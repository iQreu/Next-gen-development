import { jobs } from "@/lib/data";
import { lastSeen } from "@/lib/messages-data";
import type { Job, User } from "@/lib/types";

const CLOCK = /^\d{1,2}:\d{2}$/;

const dayNames: Record<string, string> = {
  dziś: "Dziś",
  wczoraj: "Wczoraj",
  "pon.": "Poniedziałek",
  "wt.": "Wtorek",
  "śr.": "Środa",
  "czw.": "Czwartek",
  "pt.": "Piątek",
  "sob.": "Sobota",
  "niedz.": "Niedziela",
};

/**
 * Message times in the mock data come as "9:12" (today), "wczoraj", "28 lis"
 * or "wczoraj, 20:15". Split them into a day and an optional clock time.
 */
export function parseTime(time: string): { day: string; clock?: string } {
  if (CLOCK.test(time)) return { day: "Dziś", clock: time };
  const [dayPart, clock] = time.split(",").map((s) => s.trim());
  const day = dayNames[dayPart] ?? dayPart;
  return { day, clock: clock && CLOCK.test(clock) ? clock : undefined };
}

/** Compact time for the conversation list. */
export function listTime(time: string) {
  if (CLOCK.test(time)) return time;
  return time.split(",")[0].trim();
}

/** Current time as "H:MM", only call from event handlers. */
export function nowClock() {
  const d = new Date();
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function firstName(user: User) {
  return user.name.split(/\s+/)[0];
}

/*
 * Polish first names ending in "a" are almost always female. The few exceptions
 * that matter are listed; anything unknown falls back to neutral wording.
 */
const maleNamesEndingInA = new Set(["Kuba", "Barnaba", "Bonawentura", "Kosma"]);

export function genderOf(user: User): "f" | "m" {
  const name = firstName(user);
  return name.endsWith("a") && !maleNamesEndingInA.has(name) ? "f" : "m";
}

/** "Aktywna teraz" / "Ostatnio aktywny 2 godz. temu" etc. */
export function presenceLabel(user: User) {
  const f = genderOf(user) === "f";
  if (user.online) return f ? "Aktywna teraz" : "Aktywny teraz";
  const seen = lastSeen[user.handle];
  if (seen) return `${f ? "Ostatnio aktywna" : "Ostatnio aktywny"} ${seen}`;
  return "Odpowie, gdy wróci";
}

/** Job a recruiter is hiring for, matched by company. */
export function relatedJob(user: User): Job | undefined {
  if (!user.hiring || !user.company) return undefined;
  return jobs.find((job) => job.company === user.company);
}

/** Case and diacritics insensitive match, so "zof" finds "Zofia" and "lodz" finds "Łódź". */
export function normalize(text: string) {
  return text
    .toLocaleLowerCase("pl")
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

export const workModeLabel: Record<Job["workMode"], string> = {
  zdalnie: "Zdalnie",
  hybrydowo: "Hybrydowo",
  stacjonarnie: "Stacjonarnie",
};
