import Link from "next/link";
import { Briefcase, CalendarDays, Eye, Heart, UsersRound, type LucideIcon } from "lucide-react";
import { Panel, PanelHeader } from "@/components/ui/panel";

interface Row {
  label: string;
  count: number;
  icon: LucideIcon;
  tone: "work" | "life" | "neutral";
  href?: string;
}

const toneClass = {
  work: "bg-work-soft text-work-text",
  life: "bg-life-soft text-life-text",
  neutral: "bg-surface-2 text-muted",
};

/** "Zarządzaj siecią": counts of every kind of tie, friends and connections side by side. */
export function ManagePanel({
  friends,
  contacts,
  followed,
  groups,
  events,
}: {
  friends: number;
  contacts: number;
  followed: number;
  groups: number;
  events: number;
}) {
  const rows: Row[] = [
    { label: "Znajomi", count: friends, icon: Heart, tone: "life" },
    { label: "Kontakty", count: contacts, icon: Briefcase, tone: "work" },
    { label: "Obserwowani", count: followed, icon: Eye, tone: "neutral" },
    { label: "Grupy", count: groups, icon: UsersRound, tone: "neutral", href: "/grupy" },
    { label: "Wydarzenia", count: events, icon: CalendarDays, tone: "neutral" },
  ];

  return (
    <Panel aria-labelledby="manage-title">
      <PanelHeader title={<span id="manage-title">Zarządzaj siecią</span>} />
      <ul className="px-2 pb-2">
        {rows.map(({ label, count, icon: Icon, tone, href }) => {
          const content = (
            <>
              <span
                aria-hidden
                className={`inline-flex size-8 items-center justify-center rounded-full ${toneClass[tone]}`}
              >
                <Icon className="size-4" />
              </span>
              <span className="flex-1 text-sm">{label}</span>
              <span className="font-display text-base font-semibold tabular-nums">{count}</span>
            </>
          );
          return (
            <li key={label}>
              {href ? (
                <Link
                  href={href}
                  className="flex items-center gap-3 rounded-control px-2 py-2 hover:bg-surface-2"
                >
                  {content}
                </Link>
              ) : (
                <div className="flex items-center gap-3 px-2 py-2">{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
