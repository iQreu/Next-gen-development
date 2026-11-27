import type { KnownPerson } from "@/lib/jobs-data";
import type { Relation } from "@/lib/types";

/** Polish plural: 1 oferta, 2 oferty, 5 ofert, 22 oferty, 12 ofert. */
export function plural(n: number, one: string, few: string, many: string) {
  if (n === 1) return one;
  const last = n % 10;
  const lastTwo = n % 100;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return few;
  return many;
}

/** "Tomasz i Ewa pracują tutaj", "Julia pracuje tutaj". */
export function peopleSentence(people: KnownPerson[]) {
  const names = people.map((p) => p.firstName);
  if (names.length === 0) return "";
  if (names.length === 1) return `${names[0]} pracuje tutaj`;
  if (names.length <= 3) {
    return `${names.slice(0, -1).join(", ")} i ${names.at(-1)} pracują tutaj`;
  }
  const rest = names.length - 2;
  return `${names[0]}, ${names[1]} i ${rest} ${plural(rest, "inna osoba", "inne osoby", "innych osób")} pracują tutaj`;
}

/** Lowercase and strip Polish diacritics, so "lodz" finds "Łódź". */
export function normalize(text: string) {
  return text
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}

export const relationTags: Record<
  Exclude<Relation, "brak">,
  { label: string; sphere: "praca" | "zycie" }[]
> = {
  znajomy: [{ label: "Znajomość", sphere: "zycie" }],
  kontakt: [{ label: "Kontakt", sphere: "praca" }],
  oba: [
    { label: "Znajomość", sphere: "zycie" },
    { label: "Kontakt", sphere: "praca" },
  ],
};
