import type { Sphere, User } from "@/lib/types";
import { invitations, jobs, ME, me, users } from "@/lib/data";
import { plural } from "@/lib/groups-data";

/** Work anniversaries invented for the "Urodziny i rocznice" panel. */
export const workAnniversaries: { handle: string; years: number; company: string }[] = [
  { handle: "tomasz-wierzbicki", years: 5, company: "Ostro Labs" },
  { handle: "bartek-wojcik", years: 3, company: "Fernwave" },
  { handle: "ewa-dabrowska", years: 2, company: "Ostro Labs" },
];

/** People working in the same industry as the signed-in user (product design and research). */
const sameIndustry = new Set(["kuba-lis"]);

export interface Suggestion {
  user: User;
  /** Sphere the suggestion comes from: "praca" -> connect, "zycie" -> add friend. */
  sphere: Sphere;
  reason: string;
  /** Used for ordering, higher first. */
  score: number;
}

export function mutualFriendsLabel(n: number) {
  return `${n} ${plural(n, "wspólny znajomy", "wspólnych znajomych", "wspólnych znajomych")}`;
}

export function mutualConnectionsLabel(n: number) {
  return `${n} ${plural(n, "wspólny kontakt", "wspólne kontakty", "wspólnych kontaktów")}`;
}

function workSuggestion(user: User): Suggestion | null {
  if (sameIndustry.has(user.handle)) {
    return { user, sphere: "praca", reason: "Pracujecie w tej samej branży", score: 100 + user.mutualConnections };
  }
  if (user.company && user.company === me.company) {
    return { user, sphere: "praca", reason: `Też pracuje w ${user.company}`, score: 90 + user.mutualConnections };
  }
  if (user.mutualConnections > 0) {
    return { user, sphere: "praca", reason: mutualConnectionsLabel(user.mutualConnections), score: user.mutualConnections };
  }
  return null;
}

function lifeSuggestion(user: User): Suggestion | null {
  if (user.mutualFriends > 0) {
    return { user, sphere: "zycie", reason: mutualFriendsLabel(user.mutualFriends), score: user.mutualFriends };
  }
  if (user.city === me.city) {
    return { user, sphere: "zycie", reason: "Mieszkacie w tym samym mieście", score: 0 };
  }
  return null;
}

/**
 * "Osoby, które możesz znać": people with no tie, or with only one kind of tie.
 * A friend-only person is suggested as a work contact and vice versa.
 * People with a pending invitation are left out (they are in the invitations panel).
 */
export function buildSuggestions(): Suggestion[] {
  const invited = new Set(invitations.map((i) => i.handle));
  const result: Suggestion[] = [];
  for (const user of users) {
    if (user.handle === ME || invited.has(user.handle)) continue;
    let suggestion: Suggestion | null = null;
    if (user.relation === "znajomy") suggestion = workSuggestion(user);
    else if (user.relation === "kontakt") suggestion = lifeSuggestion(user);
    else if (user.relation === "brak") {
      const work = workSuggestion(user);
      const life = lifeSuggestion(user);
      suggestion = work && life ? (work.score >= life.score ? work : life) : (work ?? life);
    }
    if (suggestion) result.push(suggestion);
  }
  return result.sort((a, b) => b.score - a.score);
}

/** Base counts for the "Zarządzaj siecią" panel (before local accept/undo changes). */
export function baseNetworkCounts() {
  const others = users.filter((u) => u.handle !== ME);
  const friends = others.filter((u) => u.relation === "znajomy" || u.relation === "oba").length;
  const contacts = others.filter((u) => u.relation === "kontakt" || u.relation === "oba").length;
  const tied = others.filter((u) => u.relation !== "brak").length;
  const companies = new Set([
    ...users.map((u) => u.company).filter((c): c is string => Boolean(c)),
    ...jobs.map((j) => j.company),
  ]).size;
  return { friends, contacts, followed: tied + companies };
}
