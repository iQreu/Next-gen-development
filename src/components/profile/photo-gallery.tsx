"use client";

import Image from "next/image";
import { useRef, useState, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { plural, type ProfilePhoto } from "@/lib/profile-data";
import { useMode } from "@/components/mode";
import { SphereTag } from "@/components/ui/sphere-tag";
import { Panel } from "@/components/ui/panel";
import { photoSrc } from "./sections";
import { HiddenByMode } from "./hidden-by-mode";

const navButton =
  "inline-flex size-10 items-center justify-center rounded-full border border-line bg-surface text-ink transition-colors hover:bg-surface-2 disabled:opacity-40";

/** Photo grid; each photo opens an accessible lightbox (native modal dialog). */
export function PhotoGallery({ photos, firstName, isMe }: { photos: ProfilePhoto[]; firstName: string; isMe: boolean }) {
  const { shows } = useMode();
  const visible = photos.filter((p) => shows(p.sphere));
  const hiddenCount = photos.length - visible.length;

  const [index, setIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const lastTrigger = useRef<number>(0);

  const current = index === null ? undefined : visible[index];

  function open(i: number) {
    lastTrigger.current = i;
    setIndex(i);
    dialogRef.current?.showModal();
  }

  function close() {
    dialogRef.current?.close();
  }

  function step(delta: number) {
    setIndex((i) => (i === null ? i : (i + delta + visible.length) % visible.length));
  }

  function onDialogKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
    }
  }

  return (
    <Panel aria-labelledby="profil-zdjecia-tytul" className="p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="profil-zdjecia-tytul" className="text-base font-semibold">
          Zdjęcia
        </h2>
        <span className="text-sm text-muted">
          {visible.length} {plural(visible.length, ["zdjęcie", "zdjęcia", "zdjęć"])}
        </span>
      </div>

      <HiddenByMode count={hiddenCount} forms={["zdjęcie", "zdjęcia", "zdjęć"]} />

      {visible.length === 0 ? (
        <p className="rounded-control bg-surface-2 p-4 text-sm text-muted">
          {isMe
            ? "Nie masz tu jeszcze zdjęć. Dodaj pierwsze w poście na stronie głównej."
            : `${firstName} nie ma tu jeszcze zdjęć.`}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {visible.map((photo, i) => (
            <li key={photo.seed}>
              <button
                ref={(node) => {
                  triggerRefs.current[i] = node;
                }}
                type="button"
                onClick={() => open(i)}
                aria-label={`Otwórz zdjęcie: ${photo.alt}`}
                className="group block w-full overflow-hidden rounded-control bg-surface-2"
              >
                <Image
                  src={photoSrc(photo.seed, 480, 480)}
                  alt=""
                  width={480}
                  height={480}
                  sizes="(min-width: 1024px) 290px, (min-width: 640px) 33vw, 50vw"
                  className="aspect-square w-full object-cover transition-opacity group-hover:opacity-90"
                />
              </button>
            </li>
          ))}
        </ul>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="profil-lightbox-opis"
        onKeyDown={onDialogKeyDown}
        onClose={() => {
          setIndex(null);
          triggerRefs.current[lastTrigger.current]?.focus();
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current) close();
        }}
        className="m-auto w-[min(64rem,calc(100%-2rem))] max-w-none overflow-hidden rounded-panel border border-line bg-surface p-0 text-ink shadow-float backdrop:bg-black/75"
      >
        {current && index !== null && (
          <div>
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
              <p className="text-sm text-muted tabular-nums">
                {index + 1} z {visible.length}
              </p>
              <button type="button" autoFocus onClick={close} aria-label="Zamknij podgląd zdjęcia" className={navButton}>
                <X className="size-5" aria-hidden />
              </button>
            </div>

            <div className="bg-surface-2">
              <Image
                key={current.seed}
                src={photoSrc(current.seed, 1200, 800)}
                alt={current.alt}
                width={1200}
                height={800}
                sizes="(min-width: 1024px) 1024px, 100vw"
                className="mx-auto max-h-[68vh] w-full object-contain"
              />
            </div>

            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <button type="button" onClick={() => step(-1)} aria-label="Poprzednie zdjęcie" className={navButton} disabled={visible.length < 2}>
                <ChevronLeft className="size-5" aria-hidden />
              </button>
              <div className="flex min-w-0 flex-col items-center gap-1 text-center">
                <p id="profil-lightbox-opis" className="text-sm font-medium">
                  {current.alt}
                </p>
                <SphereTag sphere={current.sphere} />
              </div>
              <button type="button" onClick={() => step(1)} aria-label="Następne zdjęcie" className={navButton} disabled={visible.length < 2}>
                <ChevronRight className="size-5" aria-hidden />
              </button>
            </div>
          </div>
        )}
      </dialog>
    </Panel>
  );
}
