"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { IconButton, Button } from "@/components/ui/button";
import { LazyImage, type ImageStatus } from "@/components/ui/lazy-image";
import { mediaUrl, type Image } from "@/lib/api";
import { formatYear } from "@/lib/format";
import { getKnownImage } from "@/lib/image-loader";
import { prefersReducedMotion, useReducedMotion } from "@/lib/motion";
import styles from "./slide-show.module.css";

/** How long a photo stays on the screen. Also in the stylesheet, as --dwell. */
const DWELL_MS = 6000;
const IDLE_MS = 2800;
const SWIPE_PX = 48;
/** Above this many photos one tick each would be too fine to read. */
const MAX_TICKS = 24;

export interface SlideShowProps {
  name: string;
  images: readonly Image[];
  onClose: () => void;
}

/**
 * Full-screen projection of a collection, one photo after another. Mount it to
 * start, unmount it to end. Load it lazily.
 *
 * A modal <dialog> gives the focus trap and an inert page; the element inside
 * it also asks for the real full screen, which a <dialog> itself may not.
 */
export default function SlideShow({ name, images, onClose }: SlideShowProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  // The list as it was at the start: the show must not jump when the cache refreshes.
  const [slides] = useState(images);
  const [index, setIndex] = useState(0);
  const [running, setRunning] = useState(() => slides.length > 1 && !prefersReducedMotion());
  const [statuses, setStatuses] = useState<ReadonlyMap<number, ImageStatus>>(() => new Map());
  const [idle, setIdle] = useState(false);
  const [activity, setActivity] = useState(0);
  const swipeFrom = useRef<number | null>(null);

  const last = slides.length - 1;
  const current = slides[index];
  const settled = (statuses.get(current.id) ?? "pending") !== "pending";

  const go = (next: number) => setIndex(Math.min(last, Math.max(0, next)));
  function toggle() {
    if (!running && index === last) setIndex(0);
    setRunning(!running);
  }
  function advance() {
    if (index === last) setRunning(false);
    else setIndex(index + 1);
  }
  const close = useEffectEvent(onClose);

  useLayoutEffect(() => {
    const element = dialog.current;
    const frame = screen.current;
    if (!element || !frame) return;
    const trigger = document.activeElement;
    element.showModal();
    // Not on a button: a focused one would keep the controls from stepping back.
    frame.focus();

    // A convenience only: refused on iPhones and without a recent click.
    let wasFullscreen = false;
    const onFullscreenChange = () => {
      if (document.fullscreenElement === frame) wasFullscreen = true;
      // Escape leaves the full screen before the page hears about the key; it must end the show all the same.
      else if (wasFullscreen) close();
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    // Deferred: Strict Mode mounts twice, and the click that started the show pays for one request only.
    const request = window.setTimeout(() => {
      frame.requestFullscreen?.({ navigationUI: "hide" }).catch(() => undefined);
    });

    return () => {
      window.clearTimeout(request);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      if (document.fullscreenElement === frame) void document.exitFullscreen().catch(() => undefined);
      element.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  // The controls step back when nobody touches anything; every activity restarts the wait.
  useEffect(() => {
    const timer = window.setTimeout(() => setIdle(true), IDLE_MS);
    return () => window.clearTimeout(timer);
  }, [activity]);
  function wake() {
    setIdle(false);
    setActivity((count) => count + 1);
  }

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    wake();
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    // Space pauses, unless the keyboard is on another button and means to press it.
    const onButton = event.target instanceof HTMLButtonElement && event.target.matches(":focus-visible");
    if (event.key === " " && !onButton) {
      event.preventDefault();
      if (event.type === "keydown" && !event.repeat) toggle();
    }
    if (event.type !== "keydown") return;
    if (event.key === "ArrowRight" || event.key === "PageDown") go(index + 1);
    else if (event.key === "ArrowLeft" || event.key === "PageUp") go(index - 1);
    else if (event.key === "Home") go(0);
    else if (event.key === "End") go(last);
    else return;
    event.preventDefault();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey(event);
    const element = dialog.current;
    element?.addEventListener("keydown", listener);
    element?.addEventListener("keyup", listener);
    return () => {
      element?.removeEventListener("keydown", listener);
      element?.removeEventListener("keyup", listener);
    };
  }, []);

  // Mounted: the photo on the screen, one behind and two ahead, all through the
  // image queue. New neighbours join only once the current photo is there, so it
  // never waits for them; those already mounted stay, for the crossfade.
  const layers = slides
    .map((image, position) => ({ image, position }))
    .filter(
      ({ image, position }) =>
        position === index ||
        (position >= index - 1 && position <= index + 2 && (settled || statuses.has(image.id))),
    );

  const year = formatYear(current.date_created);

  return (
    <dialog
      ref={dialog}
      aria-label={`Pokaz kolekcji ${name}`}
      data-light="off"
      className={styles.dialog}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div
        ref={screen}
        tabIndex={-1}
        className={styles.screen}
        data-light="off"
        data-idle={idle ? "" : undefined}
        onPointerMove={(event) => {
          // Fires without movement too, when something changes under a resting cursor.
          if (event.movementX !== 0 || event.movementY !== 0) wake();
        }}
        onFocus={wake}
        onPointerDown={wake}
      >
        <div
          className={styles.stage}
          onPointerDown={(event) => {
            swipeFrom.current = event.pointerType === "mouse" ? null : event.clientX;
          }}
          onPointerUp={(event) => {
            if (swipeFrom.current === null) return;
            const distance = event.clientX - swipeFrom.current;
            swipeFrom.current = null;
            if (Math.abs(distance) > SWIPE_PX) go(index + (distance < 0 ? 1 : -1));
          }}
        >
          {layers.map(({ image, position }) => (
            <div
              key={image.id}
              className={styles.photo}
              data-current={position === index ? "" : undefined}
              aria-hidden={position !== index}
            >
              <Photo
                image={image}
                onStatus={(status) => setStatuses((before) => new Map(before).set(image.id, status))}
              />
            </div>
          ))}
        </div>

        <div className={styles.caption}>
          <div className={styles.progress} aria-hidden="true">
            {slides.length <= MAX_TICKS ? (
              slides.map((image, position) => (
                <span key={image.id} className={styles.tick} data-done={position < index ? "" : undefined}>
                  {position === index && (
                    <Fill key={index} timed={running && slides.length > 1} moving={settled} onEnd={advance} />
                  )}
                </span>
              ))
            ) : (
              <>
                {index > 0 && <span className={styles.tick} style={{ flexGrow: index }} data-done="" />}
                <span className={styles.tick} style={{ flexGrow: Math.max(3, slides.length / 20) }}>
                  <Fill key={index} timed={running} moving={settled} onEnd={advance} />
                </span>
                {index < last && <span className={styles.tick} style={{ flexGrow: last - index }} />}
              </>
            )}
          </div>

          <div className={styles.title} aria-live={running ? "off" : "polite"}>
            <p className="type-wide">
              {current.title}
            </p>
            <p className="type-narrow text-base text-fg-soft tabular-nums">
              <span className="sr-only">Zdjęcie </span>
              {index + 1} z {slides.length}
              {year && `, ${year}`}
            </p>
          </div>

          <div
            className={styles.controls}
            onClick={(event) => {
              // After a press of the mouse or finger the keys belong to the show again.
              if (event.detail > 0) screen.current?.focus();
            }}
          >
            <IconButton icon="prev" label="Poprzednie" disabled={index === 0} onClick={() => go(index - 1)} size="lg" />
            <IconButton
              icon={running ? "pause" : "play"}
              label={running ? "Zatrzymaj" : index === last && last > 0 ? "Od początku" : "Odtwarzaj"}
              shortcut="Space"
              shortcutName="spacja"
              onClick={toggle}
              disabled={slides.length < 2}
              size="lg"
              variant="quiet"
            />
            <IconButton icon="next" label="Następne" disabled={index === last} onClick={() => go(index + 1)} size="lg" />
            <Button variant="plain" onClick={onClose} className={styles.end}>
              Zakończ
            </Button>
          </div>
        </div>
      </div>
      {reducedMotion && <p className="sr-only">Pokaz nie rusza sam, bo system ogranicza ruch.</p>}
    </dialog>
  );
}

function Photo({ image, onStatus }: { image: Image; onStatus: (status: ImageStatus) => void }) {
  const thumb = mediaUrl(image.thumb_src);
  const [preview] = useState(() => getKnownImage(thumb));
  return (
    <LazyImage
      src={mediaUrl(image.full_src)}
      fallbackSrc={thumb}
      preview={preview}
      alt={image.title}
      fit="contain"
      priority
      className="h-full w-full"
      onStatusChange={onStatus}
    />
  );
}

/** The current tick is the clock of the show: when it is full, the next photo comes. Pausing it pauses the show. */
function Fill({ timed, moving, onEnd }: { timed: boolean; moving: boolean; onEnd: () => void }) {
  // Once started it stays an animation, so a pause keeps the place.
  const [started, setStarted] = useState(timed);
  if (timed && !started) setStarted(true);
  return (
    <span
      className={styles.fill}
      data-timed={started ? "" : undefined}
      style={{ animationDuration: `${DWELL_MS}ms`, animationPlayState: timed && moving ? "running" : "paused" }}
      onAnimationEnd={onEnd}
    />
  );
}
