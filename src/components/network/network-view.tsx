"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import type { Sphere } from "@/lib/types";
import { getUser, groups, invitations } from "@/lib/data";
import { upcomingEventCount } from "@/lib/groups-data";
import { useMode } from "@/components/mode";
import { sphereLabel } from "@/components/ui/sphere-tag";
import { useMembership } from "@/components/groups/membership";
import { CelebrationsPanel } from "./celebrations-panel";
import {
  InvitationsPanel,
  inviteActionId,
  type InviteItem,
  type InviteStatus,
} from "./invitations-panel";
import { ManagePanel } from "./manage-panel";
import { baseNetworkCounts, buildSuggestions, type Suggestion } from "./network-data";
import {
  SUGGESTION_RESTORE_ID,
  SuggestionsPanel,
  suggestionActionId,
} from "./suggestions-panel";

const inviteSphere = { znajomy: "zycie", kontakt: "praca" } as const satisfies Record<string, Sphere>;

function focusById(id: string) {
  document.getElementById(id)?.focus();
}

export function NetworkView() {
  const { mode, shows } = useMode();
  const { created, statusOf } = useMembership();

  const [inviteStatus, setInviteStatus] = useState<Record<string, InviteStatus>>({});
  const [sent, setSent] = useState<Record<string, boolean>>({});
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [lastDismissed, setLastDismissed] = useState<Suggestion | null>(null);
  const [announcement, setAnnouncement] = useState("");

  /* Invitations: friend invites belong to "zycie", connection invites to "praca". */
  const allInvites: InviteItem[] = invitations.map((invite) => ({
    user: getUser(invite.handle),
    kind: invite.kind,
    note: invite.note,
    status: inviteStatus[invite.handle] ?? "pending",
  }));
  const visibleInvites = allInvites.filter((invite) => shows(inviteSphere[invite.kind]));

  function resolveInvite(handle: string, status: InviteStatus) {
    const invite = allInvites.find((i) => i.user.handle === handle);
    if (!invite) return;
    flushSync(() => setInviteStatus((current) => ({ ...current, [handle]: status })));
    if (status === "pending") {
      focusById(inviteActionId("accept", handle));
      setAnnouncement(`Przywrócono zaproszenie od: ${invite.user.name}`);
    } else {
      focusById(inviteActionId("undo", handle));
      setAnnouncement(
        status === "declined"
          ? `Odrzucono zaproszenie od: ${invite.user.name}`
          : invite.kind === "znajomy"
            ? `${invite.user.name} i Ty jesteście teraz znajomymi`
            : `${invite.user.name} i Ty jesteście teraz w kontakcie`,
      );
    }
  }

  /* Suggestions, split by the sphere they come from. */
  const suggestions = buildSuggestions().filter((s) => !dismissed.includes(s.user.handle));
  const sphereOrder: Sphere[] = mode === "wszystko" ? ["praca", "zycie"] : [mode];
  const sections = sphereOrder.map((sphere) => ({
    sphere,
    items: suggestions.filter((s) => s.sphere === sphere),
  }));

  function dismiss(s: Suggestion) {
    flushSync(() => {
      setDismissed((current) => [...current, s.user.handle]);
      setLastDismissed(s);
    });
    focusById(SUGGESTION_RESTORE_ID);
    setAnnouncement(`Ukryto sugestię: ${s.user.name}`);
  }

  function restore() {
    if (!lastDismissed) return;
    const handle = lastDismissed.user.handle;
    flushSync(() => {
      setDismissed((current) => current.filter((h) => h !== handle));
      setLastDismissed(null);
    });
    focusById(suggestionActionId(handle));
    setAnnouncement(`Przywrócono sugestię: ${lastDismissed.user.name}`);
  }

  function toggleSent(s: Suggestion, value: boolean) {
    setSent((current) => ({ ...current, [s.user.handle]: value }));
    setAnnouncement(
      value
        ? `Wysłano zaproszenie ${s.sphere === "praca" ? "do kontaktów" : "do znajomych"}: ${s.user.name}`
        : `Anulowano zaproszenie: ${s.user.name}`,
    );
  }

  /* Counts for the side panel follow local accept/undo and group membership. */
  const base = baseNetworkCounts();
  const accepted = allInvites.filter((i) => i.status === "accepted");
  const acceptedFriends = accepted.filter((i) => i.kind === "znajomy").length;
  const acceptedContacts = accepted.filter((i) => i.kind === "kontakt").length;
  const joinedSlugs = [...created, ...groups].filter((g) => statusOf(g) === "joined").map((g) => g.slug);

  const intro =
    mode === "wszystko"
      ? "Znajomi i kontakty zawodowe w jednym miejscu."
      : `Widzisz zaproszenia i propozycje ze sfery ${sphereLabel(mode)}.`;
  const emptyInvites =
    mode === "praca"
      ? "Nie masz nowych zaproszeń do kontaktów. Zacznij od propozycji poniżej."
      : mode === "zycie"
        ? "Nie masz nowych zaproszeń do znajomych. Zacznij od propozycji poniżej."
        : "Nie masz nowych zaproszeń. Zacznij od propozycji poniżej.";

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-start-1">
        <div>
          <h1 className="text-3xl font-semibold">Twoja sieć</h1>
          <p className="mt-1 text-muted">{intro}</p>
        </div>

        <InvitationsPanel
          items={visibleInvites}
          emptyText={emptyInvites}
          onAccept={(handle) => resolveInvite(handle, "accepted")}
          onDecline={(handle) => resolveInvite(handle, "declined")}
          onUndo={(handle) => resolveInvite(handle, "pending")}
        />

        <SuggestionsPanel
          sections={sections}
          sent={sent}
          lastDismissed={lastDismissed}
          onSend={(s) => toggleSent(s, true)}
          onCancel={(s) => toggleSent(s, false)}
          onDismiss={dismiss}
          onRestore={restore}
        />
      </div>

      <aside
        aria-label="Podsumowanie sieci"
        className="flex flex-col gap-4 lg:sticky lg:top-[76px] lg:col-start-1 lg:row-start-1"
      >
        <ManagePanel
          friends={base.friends + acceptedFriends}
          contacts={base.contacts + acceptedContacts}
          followed={base.followed + accepted.length}
          groups={joinedSlugs.length}
          events={upcomingEventCount(joinedSlugs)}
        />
        <CelebrationsPanel mode={mode} />
      </aside>

      <p role="status" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
