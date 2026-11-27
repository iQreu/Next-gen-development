import type { Relation, Sphere } from "@/lib/types";
import { groups, jobs, ME, me, posts, users } from "@/lib/data";

const others = users.filter((u) => u.handle !== ME);

/** Friends are life ties, connections are work ties; "oba" counts for both. */
export const friendCount = others.filter(
  (u) => u.relation === "znajomy" || u.relation === "oba",
).length;
export const contactCount = others.filter(
  (u) => u.relation === "kontakt" || u.relation === "oba",
).length;

/** Mock analytics number for the mini profile. */
export const profileViews = 184;

export const joinedGroups = groups.filter((g) => g.joined);
export const savedJobsCount = jobs.filter((j) => j.saved).length;

/** Upcoming events the user can see, taken from event posts. */
export const upcomingEvents = posts.filter(
  (p) => p.event?.kind === "wydarzenie" && p.sphere === "zycie",
);

/** Does a person's tie belong to the given mode's sphere? */
export function relationInSphere(relation: Relation, sphere: Sphere | "wszystko") {
  if (relation === "brak") return false;
  if (sphere === "wszystko" || relation === "oba") return true;
  return sphere === "praca" ? relation === "kontakt" : relation === "znajomy";
}

export const birthdaysToday = others.filter((u) => u.birthdayToday);

/** Jobs ranked by how many people the user knows there, skipping their own company. */
export const recommendedJobs = jobs
  .filter((j) => j.company !== me.company)
  .sort((a, b) => b.peopleThere.length - a.peopleThere.length)
  .slice(0, 2);

export const onlinePeople = others.filter((u) => u.online && u.relation !== "brak");
