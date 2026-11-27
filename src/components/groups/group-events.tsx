"use client";

import { Clock, Lock, MapPin } from "lucide-react";
import { useState } from "react";
import type { Group } from "@/lib/types";
import type { GroupEvent } from "@/lib/groups-data";
import { plural } from "@/lib/groups-data";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { useMembership } from "./membership";

/** "Nadchodzące wydarzenia" side panel. Hidden behind membership for private groups. */
export function GroupEvents({ group, events }: { group: Group; events: GroupEvent[] }) {
  const { statusOf } = useMembership();
  const [going, setGoing] = useState<Record<string, boolean>>({});
  const canSee = group.privacy === "publiczna" || statusOf(group) === "joined";

  return (
    <Panel aria-labelledby="group-events-title">
      <PanelHeader title={<span id="group-events-title">Nadchodzące wydarzenia</span>} />
      {!canSee ? (
        <p className="flex items-start gap-2 px-4 pb-4 text-sm text-muted">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
          Wydarzenia widzą tylko członkowie grupy.
        </p>
      ) : events.length === 0 ? (
        <p className="px-4 pb-4 text-sm text-muted">
          Nic nie jest zaplanowane. Zaproponuj spotkanie w poście.
        </p>
      ) : (
        <ul className="flex flex-col gap-1 px-2 pb-2">
          {events.map((event) => {
            const isGoing = going[event.id] ?? false;
            const count = event.going + (isGoing ? 1 : 0);
            return (
              <li key={event.id} className="flex gap-3 rounded-control p-2">
                <time
                  dateTime={event.date}
                  className="flex w-12 shrink-0 flex-col items-center justify-center rounded-control border border-line bg-surface-2 py-1.5"
                >
                  <span className="font-display text-xl leading-none font-semibold">{event.day}</span>
                  <span className="mt-0.5 text-xs text-muted">{event.month}</span>
                </time>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{event.title}</p>
                  <ul className="mt-0.5 flex flex-col text-[13px] text-muted">
                    <li className="inline-flex items-center gap-1.5">
                      <Clock className="size-3.5 shrink-0" aria-hidden />
                      <span>
                        {event.weekday}, {event.time}
                      </span>
                    </li>
                    <li className="inline-flex items-center gap-1.5">
                      <MapPin className="size-3.5 shrink-0" aria-hidden />
                      <span>{event.place}</span>
                    </li>
                  </ul>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <button
                      type="button"
                      aria-pressed={isGoing}
                      onClick={() => setGoing((current) => ({ ...current, [event.id]: !isGoing }))}
                      className={`inline-flex h-8 items-center rounded-full px-3 text-[13px] font-medium transition-colors ${
                        isGoing
                          ? "bg-accent-soft text-accent-text ring-1 ring-accent"
                          : "border border-line bg-surface hover:bg-surface-2"
                      }`}
                    >
                      Wezmę udział<span className="sr-only">: {event.title}</span>
                    </button>
                    <span className="text-xs text-muted">
                      {count} {plural(count, "osoba idzie", "osoby idą", "osób idzie")}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
