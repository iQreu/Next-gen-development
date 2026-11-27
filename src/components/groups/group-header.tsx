"use client";

import Image from "next/image";
import { useState } from "react";
import type { Group } from "@/lib/types";
import { getUser, ME } from "@/lib/data";
import { plural } from "@/lib/groups-data";
import { useMode } from "@/components/mode";
import { Avatar } from "@/components/ui/avatar";
import { SphereTag, sphereLabel } from "@/components/ui/sphere-tag";
import { GroupMeta } from "./group-meta";
import { JoinButton } from "./join-button";
import { useMembership } from "./membership";

function firstName(name: string) {
  return name.split(" ")[0] ?? name;
}

/** Sentence such as "Piotr, Bartosz i 2 inne osoby, które znasz, należą do grupy". */
function knownMembersSentence(names: string[], joined: boolean) {
  if (names.length === 0) {
    return joined
      ? "Należysz do tej grupy. Zaproś kogoś, kogo znasz."
      : "Nikt, kogo znasz, nie należy jeszcze do tej grupy.";
  }
  const all = [...(joined ? ["Ty"] : []), ...names.map(firstName)];
  const shown = all.slice(0, 3);
  const rest = all.length - shown.length;
  const list =
    rest > 0
      ? `${shown.join(", ")} i ${rest} ${plural(rest, "inna osoba", "inne osoby", "innych osób")}`
      : shown.length === 1
        ? shown[0]
        : `${shown.slice(0, -1).join(", ")} i ${shown[shown.length - 1]}`;
  const verb = joined ? "należycie" : all.length === 1 ? "należy" : "należą";
  return `${list} ${verb} do tej grupy.`;
}

export function GroupHeader({ group, memberHandles }: { group: Group; memberHandles: string[] }) {
  const { mode, shows } = useMode();
  const { statusOf } = useMembership();
  const [announcement, setAnnouncement] = useState("");
  const joined = statusOf(group) === "joined";

  const known = memberHandles
    .filter((handle) => handle !== ME)
    .map(getUser)
    .filter((user) => user.relation !== "brak");
  const stack = joined ? [getUser(ME), ...known] : known;

  return (
    <section aria-labelledby="group-name" className="overflow-hidden rounded-panel border border-line bg-surface">
      <div className="relative h-28 bg-surface-2 sm:h-44">
        <Image
          src={`https://picsum.photos/seed/kinnect-group-${group.slug}/1240/360`}
          alt={`Zdjęcie w tle grupy ${group.name}`}
          fill
          sizes="(min-width: 1240px) 1208px, 100vw"
          loading="eager"
          fetchPriority="high"
          className="object-cover"
        />
      </div>

      <div className="flex flex-col gap-4 px-4 pb-4 sm:px-6 sm:pb-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end">
            <Avatar
              name={group.name}
              hue={group.hue}
              size="xl"
              shape="org"
              className="-mt-10 self-start rounded-[28%] ring-4 ring-surface sm:-mt-12"
            />
            <div className="min-w-0">
              <h1 id="group-name" className="text-2xl font-semibold sm:text-3xl">
                {group.name}
              </h1>
              <GroupMeta group={group} className="mt-1.5" />
            </div>
          </div>
          <JoinButton
            group={group}
            size="md"
            onAnnounce={setAnnouncement}
            className="self-start sm:self-auto"
          />
        </div>

        <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            {stack.length > 0 && (
              <ul className="flex -space-x-2" aria-label="Osoby, które znasz, w tej grupie">
                {stack.slice(0, 5).map((user) => (
                  <li key={user.handle}>
                    <Avatar
                      name={user.handle === ME ? "Ty" : user.name}
                      hue={user.hue}
                      size="sm"
                      className="rounded-full ring-2 ring-surface"
                    />
                  </li>
                ))}
              </ul>
            )}
            <p className="text-sm text-muted">
              {knownMembersSentence(
                known.map((u) => u.name),
                joined,
              )}
            </p>
          </div>
          <SphereTag sphere={group.sphere} className="self-start sm:self-auto" />
        </div>

        {!shows(group.sphere) && mode !== "wszystko" && (
          <p className="rounded-control bg-surface-2 px-3 py-2 text-sm text-muted">
            Ta grupa należy do sfery {sphereLabel(group.sphere)}. W trybie {sphereLabel(mode)} jej
            posty nie pojawiają się w Twoim kanale.
          </p>
        )}
      </div>

      <p role="status" className="sr-only">
        {announcement}
      </p>
    </section>
  );
}
