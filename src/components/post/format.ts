import type { Audience, Relation, User } from "@/lib/types";
import { ME } from "@/lib/data";

/**
 * Polish plural forms: 1 komentarz, 2-4 komentarze, 5+ komentarzy
 * (with 12-14 falling into the "many" form).
 */
export function plural(n: number, one: string, few: string, many: string) {
  if (n === 1) return one;
  const lastDigit = n % 10;
  const lastTwo = n % 100;
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14)) return few;
  return many;
}

/** "18 komentarzy", "1 udostępnienie" etc. */
export function count(n: number, one: string, few: string, many: string) {
  return `${n.toLocaleString("pl-PL")} ${plural(n, one, few, many)}`;
}

/**
 * Mock data has no gender field. Polish female first names end with "a"
 * in this dataset, which is enough to inflect "Znajomy"/"Znajoma".
 */
export function isFemale(user: Pick<User, "name">) {
  const first = user.name.split(/\s+/)[0] ?? "";
  return first.endsWith("a");
}

/** Short label of how the signed-in user is tied to someone. */
export function relationLabel(user: Pick<User, "name" | "relation" | "handle">) {
  if (user.handle === ME) return "Ty";
  const friend = isFemale(user) ? "Znajoma" : "Znajomy";
  const labels: Record<Relation, string> = {
    znajomy: friend,
    kontakt: "Kontakt",
    oba: `${friend} i kontakt`,
    brak: "Spoza sieci",
  };
  return labels[user.relation];
}

export const audienceLabel: Record<Audience, string> = {
  publiczny: "Publiczny",
  znajomi: "Znajomi",
  kontakty: "Kontakty",
};

/** First name, used in friendly copy ("Co słychać, Marta?"). */
export function firstName(user: Pick<User, "name">) {
  return user.name.split(/\s+/)[0] ?? user.name;
}
