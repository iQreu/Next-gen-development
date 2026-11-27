"use client";

import Image from "next/image";
import {
  BadgeCheck,
  CalendarDays,
  ChevronDown,
  Globe,
  Handshake,
  ImageIcon,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import type { Audience, Post, Sphere } from "@/lib/types";
import { ME, me } from "@/lib/data";
import { useMode } from "@/components/mode";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { audienceLabel, firstName } from "@/components/post/format";
import { SpherePicker } from "./sphere-picker";

const PHOTO_SEEDS = [
  "kinnect-new-tatry",
  "kinnect-new-studio",
  "kinnect-new-coffee",
  "kinnect-new-kazimierz",
];

const audienceIcon: Record<Audience, LucideIcon> = {
  publiczny: Globe,
  znajomi: Users,
  kontakty: Handshake,
};

type Extra = { kind: "wydarzenie" | "oferta"; title: string };

const attachClass =
  "inline-flex h-9 items-center gap-2 rounded-full px-3 text-[13px] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-ink aria-pressed:bg-surface-2 aria-pressed:text-ink";

/** "Co słychać?": writes a post with sphere, audience and an optional attachment. */
export function Composer({ onPublish }: { onPublish: (post: Post) => void }) {
  const { mode } = useMode();
  const [text, setText] = useState("");
  const [sphereChoice, setSphereChoice] = useState<Sphere | null>(null);
  const [audienceChoice, setAudienceChoice] = useState<Audience | null>(null);
  const [photo, setPhoto] = useState<{ seed: string; alt: string } | null>(null);
  const [photoCount, setPhotoCount] = useState(0);
  const [extra, setExtra] = useState<Extra | null>(null);
  const [count, setCount] = useState(0);

  /* Until the user picks, the sphere follows the mode and the audience follows the sphere. */
  const sphere: Sphere = sphereChoice ?? (mode === "praca" ? "praca" : "zycie");
  const audience: Audience = audienceChoice ?? (sphere === "praca" ? "publiczny" : "znajomi");
  const AudienceIcon = audienceIcon[audience];

  const extraReady = !extra || extra.title.trim().length > 0;
  const canPublish = (text.trim().length > 0 || photo !== null) && extraReady;

  function togglePhoto() {
    if (photo) {
      setPhoto(null);
      return;
    }
    setPhoto({ seed: PHOTO_SEEDS[photoCount % PHOTO_SEEDS.length]!, alt: "" });
    setPhotoCount((n) => n + 1);
  }

  function toggleExtra(kind: Extra["kind"]) {
    if (extra?.kind === kind) {
      setExtra(null);
      return;
    }
    setExtra({ kind, title: "" });
    if (kind === "oferta") setSphereChoice("praca");
  }

  function publish() {
    if (!canPublish) return;
    const post: Post = {
      id: `nowy-${count + 1}`,
      authorHandle: ME,
      sphere,
      audience,
      time: "teraz",
      text: text.trim(),
      image: photo
        ? { seed: photo.seed, alt: photo.alt.trim() || `Zdjęcie dodane przez: ${me.name}` }
        : undefined,
      event: extra
        ? {
            kind: "wydarzenie",
            title: extra.kind === "oferta" ? `Rekrutujemy: ${extra.title.trim()}` : extra.title.trim(),
          }
        : undefined,
      reactions: {},
      comments: [],
      commentCount: 0,
      shares: 0,
    };
    onPublish(post);
    setCount((n) => n + 1);
    setText("");
    setPhoto(null);
    setExtra(null);
    setSphereChoice(null);
    setAudienceChoice(null);
  }

  return (
    <Panel className="p-4">
      <form
        aria-label="Nowy post"
        onSubmit={(event) => {
          event.preventDefault();
          publish();
        }}
      >
        <div className="flex gap-3">
          <Avatar name={me.name} hue={me.hue} />
          <label className="min-w-0 flex-1">
            <span className="sr-only">Treść posta</span>
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                  event.preventDefault();
                  publish();
                }
              }}
              rows={1}
              placeholder={`Co słychać, ${firstName(me)}?`}
              className="block max-h-60 min-h-10 w-full resize-none rounded-[1.25rem] border border-line bg-surface-2 px-4 py-2 leading-normal outline-none [field-sizing:content] placeholder:text-muted focus:border-accent focus:bg-surface focus:ring-1 focus:ring-accent"
            />
          </label>
        </div>

        {photo && (
          <div className="mt-3 space-y-2 sm:pl-[52px]">
            <div className="relative overflow-hidden rounded-control border border-line bg-surface-2">
              <Image
                src={`https://picsum.photos/seed/${photo.seed}/1120/640`}
                alt={photo.alt || "Podgląd dodanego zdjęcia"}
                width={1120}
                height={640}
                sizes="(min-width: 1280px) 560px, 100vw"
                className="h-auto w-full object-cover"
              />
              <button
                type="button"
                aria-label="Usuń zdjęcie"
                onClick={() => setPhoto(null)}
                className="absolute top-2 right-2 flex size-8 items-center justify-center rounded-full bg-surface/90 text-ink backdrop-blur hover:bg-surface"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <label className="block">
              <span className="text-xs text-muted">Opis zdjęcia dla osób korzystających z czytnika ekranu</span>
              <input
                value={photo.alt}
                onChange={(event) => setPhoto({ ...photo, alt: event.target.value })}
                placeholder="Np. Widok z Kasprowego o zachodzie słońca"
                className="mt-1 h-9 w-full rounded-control border border-line bg-surface-2 px-3 text-sm outline-none placeholder:text-muted focus:border-accent focus:ring-1 focus:ring-accent"
              />
            </label>
          </div>
        )}

        {extra && (
          <div
            className={`mt-3 flex items-center gap-3 rounded-control border p-3 sm:ml-[52px] ${
              extra.kind === "oferta" || sphere === "praca"
                ? "border-work/25 bg-work-soft"
                : "border-life/35 bg-life-soft"
            }`}
          >
            <label className="min-w-0 flex-1">
              <span className="text-xs font-medium text-ink">
                {extra.kind === "oferta" ? "Stanowisko, na które rekrutujesz" : "Nazwa i termin wydarzenia"}
              </span>
              <input
                autoFocus
                value={extra.title}
                onChange={(event) => setExtra({ ...extra, title: event.target.value })}
                placeholder={
                  extra.kind === "oferta"
                    ? "Np. Junior product designer"
                    : "Np. Grill na Zakrzówku, sobota 17:00"
                }
                className="mt-1 h-9 w-full rounded-control border border-line bg-surface px-3 text-sm outline-none placeholder:text-muted focus:border-accent focus:ring-1 focus:ring-accent"
              />
            </label>
            <button
              type="button"
              aria-label={extra.kind === "oferta" ? "Usuń ofertę pracy" : "Usuń wydarzenie"}
              onClick={() => setExtra(null)}
              className="mt-5 flex size-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2 sm:pl-[52px]">
          <SpherePicker
            name="composer-sphere"
            value={sphere}
            onChange={setSphereChoice}
            legend="Sfera posta"
          />
          <label className="relative inline-flex items-center">
            <span className="sr-only">Kto zobaczy post</span>
            <AudienceIcon className="pointer-events-none absolute left-3 size-3.5 text-muted" aria-hidden />
            <select
              value={audience}
              onChange={(event) => setAudienceChoice(event.target.value as Audience)}
              className="h-8 appearance-none rounded-full border border-line bg-surface pr-8 pl-8 text-[13px] font-medium text-ink hover:bg-surface-2"
            >
              {(Object.keys(audienceLabel) as Audience[]).map((a) => (
                <option key={a} value={a}>
                  {audienceLabel[a]}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 size-3.5 text-muted" aria-hidden />
          </label>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
          <div className="-ml-1.5 flex items-center gap-0.5">
            <button type="button" aria-pressed={photo !== null} onClick={togglePhoto} className={attachClass}>
              <ImageIcon className="size-[18px] text-life-text" aria-hidden />
              <span className="max-sm:sr-only">Zdjęcie</span>
            </button>
            <button
              type="button"
              aria-pressed={extra?.kind === "wydarzenie"}
              onClick={() => toggleExtra("wydarzenie")}
              className={attachClass}
            >
              <CalendarDays className="size-[18px] text-life-text" aria-hidden />
              <span className="max-sm:sr-only">Wydarzenie</span>
            </button>
            <button
              type="button"
              aria-pressed={extra?.kind === "oferta"}
              onClick={() => toggleExtra("oferta")}
              className={attachClass}
            >
              <BadgeCheck className="size-[18px] text-work-text" aria-hidden />
              <span className="max-sm:sr-only">Oferta pracy</span>
            </button>
          </div>
          <Button type="submit" variant="primary" disabled={!canPublish}>
            Opublikuj
          </Button>
        </div>
      </form>
    </Panel>
  );
}
