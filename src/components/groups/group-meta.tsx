"use client";

import { Globe, Lock, MessagesSquare, Users } from "lucide-react";
import type { Group } from "@/lib/types";
import { formatMembers } from "@/lib/groups-data";
import { useMembership } from "./membership";

/** Privacy, member count and activity laid out as separate items (no separators). */
export function GroupMeta({
  group,
  showActivity = true,
  className = "",
}: {
  group: Group;
  showActivity?: boolean;
  className?: string;
}) {
  const { memberCount } = useMembership();
  const PrivacyIcon = group.privacy === "prywatna" ? Lock : Globe;

  return (
    <ul className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted ${className}`}>
      <li className="inline-flex items-center gap-1.5">
        <PrivacyIcon className="size-3.5 shrink-0" aria-hidden />
        {group.privacy === "prywatna" ? "Grupa prywatna" : "Grupa publiczna"}
      </li>
      <li className="inline-flex items-center gap-1.5">
        <Users className="size-3.5 shrink-0" aria-hidden />
        {formatMembers(memberCount(group))}
      </li>
      {showActivity && (
        <li className="inline-flex items-center gap-1.5">
          <MessagesSquare className="size-3.5 shrink-0" aria-hidden />
          {group.activity}
        </li>
      )}
    </ul>
  );
}
