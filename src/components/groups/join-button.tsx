"use client";

import { Check, Lock } from "lucide-react";
import type { Group } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { nextStatus, setMembership, useMembership, type MembershipStatus } from "./membership";

function announcement(group: Group, from: MembershipStatus, to: MembershipStatus) {
  if (to === "joined") return `Dołączono do grupy ${group.name}`;
  if (to === "requested") return `Wysłano prośbę o dołączenie do grupy ${group.name}`;
  if (from === "requested") return `Anulowano prośbę o dołączenie do grupy ${group.name}`;
  return `Nie należysz już do grupy ${group.name}`;
}

/**
 * Join / leave / request toggle for a group.
 * Public: "Dołącz" <-> "Opuść". Private: "Poproś o dołączenie" -> "Prośba wysłana" + "Anuluj".
 * The button is always the first child so the same DOM node keeps focus across states.
 */
export function JoinButton({
  group,
  size = "sm",
  onAnnounce,
  className = "",
}: {
  group: Group;
  size?: "sm" | "md";
  onAnnounce?: (message: string) => void;
  className?: string;
}) {
  const { statusOf } = useMembership();
  const status = statusOf(group);

  function toggle() {
    const next = nextStatus(group, status);
    setMembership(group.slug, next);
    onAnnounce?.(announcement(group, status, next));
  }

  const variant =
    status === "joined" ? "secondary" : status === "requested" ? "ghost" : group.sphere === "praca" ? "work" : "life";

  return (
    <div className={`flex flex-row-reverse flex-wrap items-center justify-end gap-2 ${className}`}>
      <Button variant={variant} size={size} onClick={toggle}>
        {status === "joined" && (
          <>
            Opuść<span className="sr-only"> grupę {group.name}</span>
          </>
        )}
        {status === "requested" && (
          <>
            Anuluj<span className="sr-only"> prośbę o dołączenie do grupy {group.name}</span>
          </>
        )}
        {status === "none" && group.privacy === "prywatna" && (
          <>
            <Lock className="size-3.5" aria-hidden />
            Poproś o dołączenie<span className="sr-only"> do grupy {group.name}</span>
          </>
        )}
        {status === "none" && group.privacy === "publiczna" && (
          <>
            Dołącz<span className="sr-only"> do grupy {group.name}</span>
          </>
        )}
      </Button>
      {status === "requested" && (
        <span className="inline-flex items-center gap-1.5 text-sm font-medium">
          <Check className="size-4 text-accent-text" aria-hidden />
          Prośba wysłana
        </span>
      )}
    </div>
  );
}
