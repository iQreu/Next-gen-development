"use client";

import Link from "next/link";
import { Briefcase, Check, Heart, Users, X } from "lucide-react";
import type { User } from "@/lib/types";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { mutualConnectionsLabel, mutualFriendsLabel } from "./network-data";

export type InviteKind = "znajomy" | "kontakt";
export type InviteStatus = "pending" | "accepted" | "declined";

export interface InviteItem {
  user: User;
  kind: InviteKind;
  note?: string;
  status: InviteStatus;
}

/** DOM ids used to move focus between a row's actions after it collapses or is restored. */
export function inviteActionId(action: "accept" | "undo", handle: string) {
  return `invite-${action}-${handle}`;
}

const kindLabel: Record<InviteKind, string> = {
  znajomy: "Zaproszenie do znajomych",
  kontakt: "Zaproszenie do kontaktów",
};

function KindLabel({ kind }: { kind: InviteKind }) {
  const Icon = kind === "znajomy" ? Heart : Briefcase;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${
        kind === "znajomy" ? "bg-life-soft text-life-text" : "bg-work-soft text-work-text"
      }`}
    >
      <Icon className="size-3" aria-hidden />
      {kindLabel[kind]}
    </span>
  );
}

export function InvitationsPanel({
  items,
  emptyText,
  onAccept,
  onDecline,
  onUndo,
}: {
  items: InviteItem[];
  emptyText: string;
  onAccept: (handle: string) => void;
  onDecline: (handle: string) => void;
  onUndo: (handle: string) => void;
}) {
  const pending = items.filter((i) => i.status === "pending").length;

  return (
    <Panel aria-labelledby="invitations-title">
      <PanelHeader
        title={
          <span id="invitations-title" className="inline-flex items-center gap-2">
            Zaproszenia
            {pending > 0 && (
              <span className="rounded-full bg-accent px-2 text-xs leading-5 font-semibold text-on-accent">
                {pending}
                <span className="sr-only"> oczekujące</span>
              </span>
            )}
          </span>
        }
      />

      {items.length === 0 ? (
        <p className="px-4 pb-5 text-sm text-muted">{emptyText}</p>
      ) : (
        <ul className="pb-1">
          {items.map((item) => (
            <li key={item.user.handle} className="border-t border-line first:border-t-0">
              {item.status === "pending" ? (
                <PendingInvite
                  item={item}
                  onAccept={onAccept}
                  onDecline={onDecline}
                />
              ) : (
                <ResolvedInvite item={item} onUndo={onUndo} />
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function PendingInvite({
  item,
  onAccept,
  onDecline,
}: {
  item: InviteItem;
  onAccept: (handle: string) => void;
  onDecline: (handle: string) => void;
}) {
  const { user, kind, note } = item;
  return (
    <article className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
      <div className="flex min-w-0 flex-1 gap-3">
        <Avatar name={user.name} hue={user.hue} size="lg" online={user.online} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="font-semibold">
              <Link href={`/profil/${user.handle}`} className="rounded-sm hover:underline">
                {user.name}
              </Link>
            </h3>
            <KindLabel kind={kind} />
          </div>
          <p className="text-sm text-muted">{user.headline}</p>
          <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[13px] text-muted">
            {user.mutualFriends > 0 && (
              <li className="inline-flex items-center gap-1.5">
                <Heart className="size-3.5 text-life-text" aria-hidden />
                {mutualFriendsLabel(user.mutualFriends)}
              </li>
            )}
            {user.mutualConnections > 0 && (
              <li className="inline-flex items-center gap-1.5">
                <Users className="size-3.5 text-work-text" aria-hidden />
                {mutualConnectionsLabel(user.mutualConnections)}
              </li>
            )}
          </ul>
          {note && (
            <blockquote
              className={`mt-2.5 border-l-2 pl-3 text-sm italic ${
                kind === "znajomy" ? "border-life" : "border-work"
              }`}
            >
              <p>„{note}”</p>
            </blockquote>
          )}
        </div>
      </div>
      <div className="flex gap-2 sm:shrink-0 sm:flex-col-reverse sm:items-stretch lg:flex-row">
        <Button size="sm" variant="ghost" onClick={() => onDecline(user.handle)}>
          Odrzuć<span className="sr-only"> zaproszenie od: {user.name}</span>
        </Button>
        <Button
          id={inviteActionId("accept", user.handle)}
          size="sm"
          variant={kind === "znajomy" ? "life" : "work"}
          onClick={() => onAccept(user.handle)}
        >
          <Check className="size-4" aria-hidden />
          Akceptuj<span className="sr-only"> zaproszenie od: {user.name}</span>
        </Button>
      </div>
    </article>
  );
}

function ResolvedInvite({ item, onUndo }: { item: InviteItem; onUndo: (handle: string) => void }) {
  const { user, kind, status } = item;
  const accepted = status === "accepted";
  const text = accepted
    ? kind === "znajomy"
      ? `${user.name} i Ty jesteście teraz znajomymi.`
      : `${user.name} i Ty jesteście teraz w kontakcie.`
    : `Odrzucono zaproszenie od: ${user.name}. Ta osoba nie dostanie powiadomienia.`;
  const Icon = accepted ? Check : X;

  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span
        aria-hidden
        className={`inline-flex size-8 shrink-0 items-center justify-center rounded-full ${
          !accepted ? "bg-surface-2 text-muted" : kind === "znajomy" ? "bg-life-soft text-life-text" : "bg-work-soft text-work-text"
        }`}
      >
        <Icon className="size-4" />
      </span>
      <p className="min-w-0 flex-1 text-sm">{text}</p>
      <Button
        id={inviteActionId("undo", user.handle)}
        size="sm"
        variant="ghost"
        onClick={() => onUndo(user.handle)}
      >
        Cofnij
      </Button>
    </div>
  );
}
