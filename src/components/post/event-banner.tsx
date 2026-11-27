import { Award, BadgeCheck, Briefcase, CalendarDays, PartyPopper, type LucideIcon } from "lucide-react";
import type { PostEvent, Sphere } from "@/lib/types";

const kinds: Record<PostEvent["kind"], { label: string; icon: LucideIcon }> = {
  "nowa-praca": { label: "Nowa praca", icon: Briefcase },
  rocznica: { label: "Rocznica", icon: PartyPopper },
  certyfikat: { label: "Certyfikat", icon: Award },
  wydarzenie: { label: "Wydarzenie", icon: CalendarDays },
};

/** Recruitment posts are stored as events whose title starts with "Rekrutujemy". */
function describe(event: PostEvent) {
  if (event.kind === "wydarzenie" && /^rekrutujemy/i.test(event.title)) {
    return { label: "Rekrutacja", icon: BadgeCheck };
  }
  return kinds[event.kind];
}

/** Milestone or event attached to a post, tinted with the post's sphere. */
export function EventBanner({ event, sphere }: { event: PostEvent; sphere: Sphere }) {
  const { label, icon: Icon } = describe(event);
  const work = sphere === "praca";
  return (
    <div
      className={`flex items-center gap-3.5 rounded-control border p-3.5 ${
        work
          ? "border-work/25 bg-work-soft text-work-text"
          : "border-life/35 bg-life-soft text-life-text"
      }`}
    >
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-[0.75rem] ${
          work ? "bg-work text-on-work" : "bg-life text-on-life"
        }`}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium">{label}</p>
        <p className="font-display text-[17px] leading-snug font-semibold text-ink">
          {event.title}
        </p>
      </div>
    </div>
  );
}
