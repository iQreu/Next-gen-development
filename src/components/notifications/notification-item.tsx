"use client";

import Link from "next/link";
import { Cake, Check, Ellipsis } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { sphereLabel } from "@/components/ui/sphere-tag";
import { getUser } from "@/lib/data";
import type { Notification } from "@/lib/types";
import { kindMeta, kindOf, relativeTime } from "./kinds";
import { Menu } from "./menu";

export type Rsvp = "tak" | "moze";

interface NotificationItemProps {
  notification: Notification;
  onOpen: () => void;
  onToggleRead: () => void;
  onMute: () => void;
  wished: boolean;
  onWish: () => void;
  rsvp?: Rsvp;
  onRsvp: (answer: Rsvp) => void;
}

export function NotificationItem({
  notification,
  onOpen,
  onToggleRead,
  onMute,
  wished,
  onWish,
  rsvp,
  onRsvp,
}: NotificationItemProps) {
  const actor = getUser(notification.actorHandle);
  const kind = kindOf(notification);
  const { icon: Icon } = kindMeta[kind];
  const unread = !notification.read;
  const work = notification.sphere === "praca";

  return (
    <li
      className={`relative flex gap-3 rounded-control px-3 py-3 transition-colors ${
        unread ? "bg-accent-soft" : "hover:bg-surface-2"
      }`}
    >
      <span aria-hidden className="relative flex shrink-0 self-start">
        <Avatar name={actor.name} hue={actor.hue} size="md" />
        <span
          className={`absolute -right-1 -bottom-1 inline-flex size-5 items-center justify-center rounded-full ring-2 ring-surface ${
            work ? "bg-work text-on-work" : "bg-life text-on-life"
          }`}
        >
          <Icon className="size-3" strokeWidth={2.4} />
        </span>
      </span>

      <div className="min-w-0 flex-1">
        <Link
          id={`notification-${notification.id}`}
          href={notification.href}
          onClick={onOpen}
          className="block rounded-[0.375rem] leading-snug after:absolute after:inset-0 after:rounded-control after:content-['']"
        >
          <strong className="font-semibold">{actor.name}</strong>{" "}
          <span>{notification.text}</span>
        </Link>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted">
          <span className={unread ? "font-medium text-accent-text" : undefined}>
            {relativeTime(notification.time)}
          </span>
          <span className="sr-only">
            , {sphereLabel(notification.sphere)}
            {unread ? ", nieprzeczytane" : ""}
          </span>
        </p>

        {kind === "urodziny" && (
          <div className="relative z-10 mt-2.5">
            {wished ? (
              <Button size="sm" aria-disabled="true" className="cursor-default">
                <Check className="size-4" aria-hidden />
                Życzenia wysłane
              </Button>
            ) : (
              <Button size="sm" variant="life" onClick={onWish}>
                <Cake className="size-4" aria-hidden />
                Złóż życzenia
              </Button>
            )}
          </div>
        )}

        {kind === "wydarzenie" && (
          <div role="group" aria-label="Odpowiedź na zaproszenie" className="relative z-10 mt-2.5 flex flex-wrap gap-2">
            {(
              [
                ["tak", "Wezmę udział"],
                ["moze", "Może"],
              ] as const
            ).map(([value, label]) => {
              const active = rsvp === value;
              return (
                <Button
                  key={value}
                  size="sm"
                  variant={active ? "primary" : "secondary"}
                  aria-pressed={active}
                  onClick={() => onRsvp(value)}
                >
                  {active && <Check className="size-4" aria-hidden />}
                  {label}
                </Button>
              );
            })}
          </div>
        )}
      </div>

      {/* focus-within lifts the open menu above the following items */}
      <div className="relative z-10 flex shrink-0 flex-col items-center gap-1 self-start focus-within:z-20">
        <Menu
          label={`Więcej: powiadomienie od ${actor.name}`}
          icon={<Ellipsis className="size-[18px]" aria-hidden />}
          items={[
            {
              id: "read",
              label: unread ? "Oznacz jako przeczytane" : "Oznacz jako nieprzeczytane",
              onSelect: onToggleRead,
            },
            { id: "mute", label: "Wyłącz takie powiadomienia", onSelect: onMute },
          ]}
        />
        {unread && <span aria-hidden className="size-2.5 rounded-full bg-accent" />}
      </div>
    </li>
  );
}
