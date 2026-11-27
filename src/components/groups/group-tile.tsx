"use client";

import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import type { Group } from "@/lib/types";
import { Avatar } from "@/components/ui/avatar";
import { SphereTag } from "@/components/ui/sphere-tag";
import { GroupMeta } from "./group-meta";
import { JoinButton } from "./join-button";

export function GroupTile({
  group,
  createdByMe = false,
  onAnnounce,
}: {
  group: Group;
  createdByMe?: boolean;
  onAnnounce?: (message: string) => void;
}) {
  return (
    <article className="flex h-full flex-col gap-3 rounded-panel border border-line bg-surface p-4">
      <div className="flex items-start gap-3">
        <Avatar name={group.name} hue={group.hue} size="lg" shape="org" />
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold">
            {createdByMe ? (
              group.name
            ) : (
              <Link href={`/grupy/${group.slug}`} className="rounded-sm hover:underline">
                {group.name}
              </Link>
            )}
          </h3>
          <GroupMeta group={group} className="mt-1" />
        </div>
      </div>

      <p className="text-sm text-muted">{group.description}</p>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
        <SphereTag sphere={group.sphere} />
        {createdByMe ? (
          <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-accent-text">
            <ShieldCheck className="size-4" aria-hidden />
            Jesteś administratorką
          </span>
        ) : (
          <JoinButton group={group} onAnnounce={onAnnounce} />
        )}
      </div>
    </article>
  );
}
