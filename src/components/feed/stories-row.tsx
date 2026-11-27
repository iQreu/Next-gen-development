"use client";

import Image from "next/image";
import { Check, ChevronLeft, ChevronRight, Plus, Send, Shuffle } from "lucide-react";
import { useState } from "react";
import type { Sphere, Story } from "@/lib/types";
import { getUser, ME, me, stories as initialStories } from "@/lib/data";
import { useMode } from "@/components/mode";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { SphereTag } from "@/components/ui/sphere-tag";
import { firstName } from "@/components/post/format";
import { Modal, ModalCloseButton } from "./modal";
import { SpherePicker } from "./sphere-picker";

const NEW_STORY_SEEDS = [
  "kinnect-my-story-tatry",
  "kinnect-my-story-clay",
  "kinnect-my-story-studio",
  "kinnect-my-story-tram",
];

const storySrc = (seed: string, w: number, h: number) =>
  `https://picsum.photos/seed/${seed}/${w}/${h}`;

function ringClass(story: Story) {
  if (story.seen) return "bg-line";
  return story.sphere === "praca" ? "bg-work" : "bg-life";
}

function StoryTile({ story, onOpen }: { story: Story; onOpen: () => void }) {
  const author = getUser(story.authorHandle);
  const name = story.authorHandle === ME ? "Twoja relacja" : firstName(author);
  return (
    <li className="shrink-0 snap-start">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Relacja: ${author.name}${story.seen ? ", obejrzana" : ", nowa"}`}
        className="group flex w-[108px] flex-col overflow-hidden rounded-control border border-line bg-surface text-left"
      >
        <span className="relative block h-[136px] w-full overflow-hidden bg-surface-2">
          <Image
            src={storySrc(story.imageSeed, 216, 272)}
            alt={`Podgląd relacji: ${author.name}`}
            fill
            sizes="108px"
            className={`object-cover transition duration-300 group-hover:scale-105 ${
              story.seen ? "opacity-70 saturate-[.6]" : ""
            }`}
          />
          <span className={`absolute top-2 left-2 rounded-full p-[2.5px] ${ringClass(story)}`}>
            <span className="block rounded-full bg-surface p-[2px]">
              <Avatar name={author.name} hue={author.hue} size="sm" />
            </span>
          </span>
        </span>
        <span
          className={`truncate px-2.5 py-2 text-xs ${
            story.seen ? "font-medium text-muted" : "font-semibold text-ink"
          }`}
        >
          {name}
        </span>
      </button>
    </li>
  );
}

function StoryViewer({
  story,
  prev,
  next,
  onNavigate,
}: {
  story: Story;
  prev?: Story;
  next?: Story;
  onNavigate: (id: string) => void;
}) {
  const author = getUser(story.authorHandle);
  const [reply, setReply] = useState("");
  const [sent, setSent] = useState(false);
  const navClass =
    "absolute top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-surface/90 text-ink backdrop-blur hover:bg-surface";

  return (
    <div className="relative h-[min(680px,calc(100dvh-2rem))] bg-surface-2">
      <Image
        src={storySrc(story.imageSeed, 760, 1360)}
        alt={`Relacja od: ${author.name}`}
        fill
        sizes="400px"
        className="object-cover"
      />
      <div className="absolute inset-x-0 top-0 flex items-center gap-2 p-3">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-surface/90 py-1 pr-3 pl-1 backdrop-blur">
          <Avatar name={author.name} hue={author.hue} size="sm" />
          <span className="truncate text-sm font-semibold">{author.name}</span>
          <SphereTag sphere={story.sphere} className="ml-auto shrink-0" />
        </div>
        <ModalCloseButton className="bg-surface/90 text-ink backdrop-blur hover:bg-surface" />
      </div>

      {prev && (
        <button
          type="button"
          aria-label="Poprzednia relacja"
          onClick={() => onNavigate(prev.id)}
          className={`${navClass} left-3`}
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
      )}
      {next && (
        <button
          type="button"
          aria-label="Następna relacja"
          onClick={() => onNavigate(next.id)}
          className={`${navClass} right-3`}
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      )}

      {story.authorHandle !== ME && (
        <div className="absolute inset-x-0 bottom-0 p-3" role="status" aria-live="polite">
          {sent ? (
            <p className="flex items-center gap-2 rounded-full bg-surface/90 px-4 py-2.5 text-sm backdrop-blur">
              <Check className="size-4 shrink-0 text-accent-text" aria-hidden />
              Wysłano odpowiedź w wiadomości
            </p>
          ) : (
            <form
              className="flex items-center gap-2 rounded-full bg-surface/90 p-1 pl-4 backdrop-blur"
              onSubmit={(event) => {
                event.preventDefault();
                if (reply.trim()) setSent(true);
              }}
            >
              <label className="min-w-0 flex-1">
                <span className="sr-only">Odpowiedz na relację</span>
                <input
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                  placeholder="Odpowiedz na relację"
                  className="w-full bg-transparent text-sm outline-none placeholder:text-muted"
                />
              </label>
              <button
                type="submit"
                aria-label="Wyślij odpowiedź"
                disabled={!reply.trim()}
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent disabled:opacity-50"
              >
                <Send className="size-4" aria-hidden />
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

function NewStoryForm({
  defaultSphere,
  onPublish,
}: {
  defaultSphere: Sphere;
  onPublish: (story: Story) => void;
}) {
  const [seedIndex, setSeedIndex] = useState(0);
  const [sphere, setSphere] = useState<Sphere>(defaultSphere);
  const seed = NEW_STORY_SEEDS[seedIndex % NEW_STORY_SEEDS.length]!;

  return (
    <form
      method="dialog"
      onSubmit={() =>
        onPublish({
          id: `moja-${seed}-${seedIndex}`,
          authorHandle: ME,
          sphere,
          imageSeed: seed,
          seen: true,
        })
      }
    >
      <div className="flex items-center justify-between gap-3 px-4 pt-3 pb-2">
        <h2 className="text-lg font-semibold">Nowa relacja</h2>
        <ModalCloseButton className="-mr-1.5 text-muted hover:bg-surface-2 hover:text-ink" />
      </div>
      <div className="space-y-3 px-4">
        <div className="relative h-[min(320px,45dvh)] overflow-hidden rounded-control border border-line bg-surface-2">
          <Image
            src={storySrc(seed, 640, 720)}
            alt="Zdjęcie wybrane do relacji"
            fill
            sizes="380px"
            className="object-cover"
          />
          <Button
            size="sm"
            onClick={() => setSeedIndex((i) => i + 1)}
            className="absolute right-2 bottom-2"
          >
            <Shuffle className="size-4" aria-hidden />
            Wybierz inne zdjęcie
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-muted">Pokaż w sferze</span>
          <SpherePicker name="story-sphere" value={sphere} onChange={setSphere} legend="Sfera relacji" />
        </div>
      </div>
      <div className="mt-4 flex justify-end gap-2 border-t border-line p-4">
        <Button variant="primary" type="submit">
          Opublikuj relację
        </Button>
      </div>
    </form>
  );
}

/** "Relacje": add tile for the user, then stories of people, filtered by mode. */
export function StoriesRow() {
  const { mode, shows } = useMode();
  const [items, setItems] = useState<Story[]>(initialStories);
  const [viewing, setViewing] = useState<{ id: string; queue: string[] } | null>(null);
  const [creating, setCreating] = useState(false);

  const visible = items.filter((s) => shows(s.sphere));

  function markSeen(id: string) {
    setItems((prev) => prev.map((s) => (s.id === id ? { ...s, seen: true } : s)));
  }

  function open(id: string) {
    setViewing({ id, queue: visible.map((s) => s.id) });
    markSeen(id);
  }

  function navigate(id: string) {
    setViewing((v) => (v ? { ...v, id } : v));
    markSeen(id);
  }

  const active = viewing ? items.find((s) => s.id === viewing.id) : undefined;
  const queueIndex = viewing ? viewing.queue.indexOf(viewing.id) : -1;
  const byId = (id?: string) => (id ? items.find((s) => s.id === id) : undefined);

  return (
    <section aria-labelledby="stories-title">
      <h2 id="stories-title" className="sr-only">
        Relacje
      </h2>
      <ul className="-mx-4 flex snap-x gap-2.5 overflow-x-auto scroll-px-4 px-4 pb-1 [scrollbar-width:thin] [scrollbar-color:var(--line)_transparent] sm:mx-0 sm:scroll-px-0 sm:px-0">
        <li className="shrink-0 snap-start">
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="group flex w-[108px] flex-col overflow-hidden rounded-control border border-line bg-surface text-left"
          >
            <span className="relative flex h-[136px] w-full items-center justify-center bg-accent-soft transition-colors">
              <Avatar name={me.name} hue={me.hue} size="lg" />
              <span className="absolute -bottom-3.5 left-1/2 flex size-7 -translate-x-1/2 items-center justify-center rounded-full bg-accent text-on-accent ring-[3px] ring-surface transition-transform group-hover:scale-110">
                <Plus className="size-4" strokeWidth={2.5} aria-hidden />
              </span>
            </span>
            <span className="px-2.5 pt-4 pb-2 text-center text-xs font-semibold">Dodaj relację</span>
          </button>
        </li>
        {visible.map((story) => (
          <StoryTile key={story.id} story={story} onOpen={() => open(story.id)} />
        ))}
      </ul>

      {viewing && active && (
        <Modal label={`Relacja: ${getUser(active.authorHandle).name}`} onClose={() => setViewing(null)}>
          <StoryViewer
            key={active.id}
            story={active}
            prev={byId(viewing.queue[queueIndex - 1])}
            next={byId(viewing.queue[queueIndex + 1])}
            onNavigate={navigate}
          />
        </Modal>
      )}

      {creating && (
        <Modal label="Nowa relacja" onClose={() => setCreating(false)}>
          <NewStoryForm
            defaultSphere={mode === "praca" ? "praca" : "zycie"}
            onPublish={(story) => setItems((prev) => [story, ...prev.filter((s) => s.id !== story.id)])}
          />
        </Modal>
      )}
    </section>
  );
}
