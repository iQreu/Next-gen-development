import Link from "next/link";
import { Bookmark, CalendarDays, Eye } from "lucide-react";
import { me } from "@/lib/data";
import { Avatar } from "@/components/ui/avatar";
import { Panel, PanelHeader } from "@/components/ui/panel";
import {
  contactCount,
  friendCount,
  joinedGroups,
  profileViews,
  savedJobsCount,
  upcomingEvents,
} from "./feed-data";

const rowClass =
  "flex items-center gap-3 rounded-control px-2 py-2 text-sm transition-colors hover:bg-surface-2";

/** Mini profile and shortcuts for the signed-in user (desktop only). */
export function LeftRail() {
  const profileHref = `/profil/${me.handle}`;
  const nextEvent = upcomingEvents[0]?.event?.title;

  return (
    <div className="space-y-4">
      <Panel aria-labelledby="mini-profile-name" className="overflow-hidden">
        {/* Band follows the mode accent */}
        <div aria-hidden className="h-14 bg-accent-soft transition-colors" />
        <div className="px-4 pb-4">
          <Link
            href={profileHref}
            tabIndex={-1}
            aria-hidden
            className="-mt-7 inline-flex rounded-full ring-4 ring-surface"
          >
            <Avatar name={me.name} hue={me.hue} size="lg" />
          </Link>
          <h2 id="mini-profile-name" className="mt-2 text-lg font-semibold">
            <Link href={profileHref} className="hover:underline">
              {me.name}
            </Link>
          </h2>
          <p className="text-sm text-muted">{me.headline}</p>
        </div>

        <ul className="border-t border-line p-2 text-sm">
          <li>
            <Link href="/siec" className={`${rowClass} justify-between`}>
              <span className="flex items-center gap-2.5">
                <span aria-hidden className="size-2 rounded-full bg-life" />
                Znajomi
              </span>
              <span className="font-display font-semibold">{friendCount}</span>
            </Link>
          </li>
          <li>
            <Link href="/siec" className={`${rowClass} justify-between`}>
              <span className="flex items-center gap-2.5">
                <span aria-hidden className="size-2 rounded-full bg-work" />
                Kontakty
              </span>
              <span className="font-display font-semibold">{contactCount}</span>
            </Link>
          </li>
          <li>
            <Link href={profileHref} className={`${rowClass} justify-between`}>
              <span className="flex items-center gap-2.5">
                <Eye className="-ml-0.5 size-3.5 text-muted" aria-hidden />
                Wyświetlenia profilu
              </span>
              <span className="font-display font-semibold">{profileViews}</span>
            </Link>
          </li>
        </ul>
      </Panel>

      <Panel as="nav" aria-labelledby="shortcuts-title">
        <PanelHeader title={<span id="shortcuts-title">Twoje skróty</span>} />
        <ul className="px-2 pb-2">
          {joinedGroups.map((group) => (
            <li key={group.slug}>
              <Link href={`/grupy/${group.slug}`} className={rowClass}>
                <Avatar name={group.name} hue={group.hue} size="sm" shape="org" />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{group.name}</span>
                  <span className="block truncate text-xs text-muted">{group.activity}</span>
                </span>
              </Link>
            </li>
          ))}
          <li aria-hidden className="mx-2 my-1.5 border-t border-line" />
          <li>
            <Link href="/praca" className={rowClass}>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-[28%] bg-work-soft text-work-text">
                <Bookmark className="size-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1 font-medium">Zapisane oferty</span>
              {savedJobsCount > 0 && (
                <span className="rounded-full bg-surface-2 px-2 text-xs font-medium text-muted">
                  {savedJobsCount}
                </span>
              )}
            </Link>
          </li>
          <li>
            <Link href="/grupy" className={rowClass}>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-[28%] bg-life-soft text-life-text">
                <CalendarDays className="size-4" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block font-medium">Wydarzenia</span>
                {nextEvent && (
                  <span className="block truncate text-xs text-muted">{nextEvent}</span>
                )}
              </span>
            </Link>
          </li>
        </ul>
      </Panel>
    </div>
  );
}
