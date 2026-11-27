import Image from "next/image";
import type { ReactNode } from "react";
import {
  Baby,
  GraduationCap,
  Heart,
  House,
  MapPin,
  PawPrint,
  Plane,
  Sparkles,
  Truck,
  type LucideIcon,
} from "lucide-react";
import type { User } from "@/lib/types";
import {
  CURRENT_YEAR,
  formatPeriod,
  lifeEventLabels,
  yearsLabel,
  type Education,
  type Experience,
  type Language,
  type LifeEvent,
  type LifeEventKind,
  type Profile,
  type ProfilePhoto,
} from "@/lib/profile-data";
import { Avatar } from "@/components/ui/avatar";
import { Panel, PanelHeader } from "@/components/ui/panel";

export type HeadingLevel = "h3" | "h4";

/* Panel wrapper used by every overview section. */
export function Section({
  id,
  title,
  action,
  children,
}: {
  id: string;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Panel aria-labelledby={id}>
      <PanelHeader title={<span id={id}>{title}</span>} action={action} />
      <div className="px-4 pb-4">{children}</div>
    </Panel>
  );
}

/** Subheading used when a section body is shown inside a collapsed summary. */
export function SubHeading({ children }: { children: ReactNode }) {
  return <h3 className="mt-5 mb-2 text-[15px] font-semibold first:mt-0">{children}</h3>;
}

export function AboutBody({ text }: { text: string }) {
  return <p className="max-w-[68ch] text-pretty">{text}</p>;
}

function durationOf(period: Experience["period"]) {
  return yearsLabel((period.to ?? CURRENT_YEAR) - period.from);
}

/** Career history: a real sequence, so a connecting line is appropriate. */
export function ExperienceTimeline({ items, level = "h3" }: { items: Experience[]; level?: HeadingLevel }) {
  const H = level;
  return (
    <ol>
      {items.map((item, i) => (
        <li key={`${item.company}-${item.role}`} className="relative flex gap-4 pb-6 last:pb-0">
          {i < items.length - 1 && (
            <span aria-hidden className="absolute top-12 bottom-1 left-5 w-px bg-line" />
          )}
          <span aria-hidden>
            <Avatar name={item.company} hue={item.companyHue} size="md" shape="org" />
          </span>
          <div className="min-w-0 flex-1">
            <H className="text-[15px] font-semibold">{item.role}</H>
            <p className="text-sm">{item.company}</p>
            <p className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-muted">
              <span>{formatPeriod(item.period)}</span>
              <span>{durationOf(item.period)}</span>
              <span>{item.place}</span>
            </p>
            {item.description.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm marker:text-muted">
                {item.description.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function EducationList({ items, level = "h3" }: { items: Education[]; level?: HeadingLevel }) {
  const H = level;
  return (
    <ul className="space-y-4">
      {items.map((item) => (
        <li key={item.school + item.degree} className="flex gap-4">
          <span aria-hidden>
            <Avatar name={item.school} hue={item.hue} size="md" shape="org" />
          </span>
          <div className="min-w-0">
            <H className="text-[15px] font-semibold">{item.school}</H>
            <p className="text-sm">{item.degree}</p>
            <p className="text-sm text-muted">{formatPeriod(item.period)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function LanguagesList({ items }: { items: Language[] }) {
  return (
    <dl className="divide-y divide-line">
      {items.map((item) => (
        <div key={item.name} className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
          <dt className="font-medium">{item.name}</dt>
          <dd className="text-right text-sm text-muted">{item.level}</dd>
        </div>
      ))}
    </dl>
  );
}

export function InterestChips({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Zainteresowania">
      {items.map((item) => (
        <li key={item} className="rounded-full bg-life-soft px-3 py-1 text-sm text-life-text">
          {item}
        </li>
      ))}
    </ul>
  );
}

/** Bio, places and interests. */
export function LifeBody({ user, profile }: { user: User; profile: Profile }) {
  return (
    <div className="space-y-4">
      {user.bio && <p className="text-pretty">{user.bio}</p>}
      <dl className="space-y-2 text-sm">
        <div className="flex items-center gap-2">
          <House className="size-4 shrink-0 text-muted" aria-hidden />
          <dt className="text-muted">Mieszka w:</dt>
          <dd className="font-medium">{user.city}</dd>
        </div>
        <div className="flex items-center gap-2">
          <MapPin className="size-4 shrink-0 text-muted" aria-hidden />
          <dt className="text-muted">Rodzinne miasto:</dt>
          <dd className="font-medium">{profile.hometown}</dd>
        </div>
      </dl>
      <InterestChips items={profile.interests} />
    </div>
  );
}

const lifeEventIcons: Record<LifeEventKind, LucideIcon> = {
  przeprowadzka: Truck,
  slub: Heart,
  podroz: Plane,
  "nowe-hobby": Sparkles,
  rodzina: Baby,
  zwierzak: PawPrint,
  studia: GraduationCap,
};

/** Life events, newest first. Years are a real sequence, so they act as markers. */
export function LifeEventsTimeline({ items }: { items: LifeEvent[] }) {
  return (
    <ol>
      {items.map((event) => {
        const Icon = lifeEventIcons[event.kind];
        return (
          <li key={`${event.year}-${event.title}`} className="group grid grid-cols-[3rem_minmax(0,1fr)] gap-x-3">
            <span className="font-display pt-px font-semibold tabular-nums">{event.year}</span>
            <div className="relative border-l border-line pb-5 pl-4 group-last:pb-0">
              <span aria-hidden className="absolute top-2 -left-[5px] size-2.5 rounded-full border-2 border-surface bg-life" />
              <p className="font-medium">{event.title}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
                <Icon className="size-3.5" aria-hidden />
                {lifeEventLabels[event.kind]}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function photoSrc(seed: string, w: number, h: number) {
  return `https://picsum.photos/seed/${seed}/${w}/${h}`;
}

export function PhotosPreview({ photos }: { photos: ProfilePhoto[] }) {
  return (
    <ul className="grid grid-cols-3 gap-1.5">
      {photos.map((photo) => (
        <li key={photo.seed} className="overflow-hidden rounded-control bg-surface-2">
          <Image
            src={photoSrc(photo.seed, 400, 400)}
            alt={photo.alt}
            width={400}
            height={400}
            sizes="(min-width: 1024px) 240px, 33vw"
            className="aspect-square w-full object-cover"
          />
        </li>
      ))}
    </ul>
  );
}
