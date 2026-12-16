"use client";

import { mediaUrl, type Image } from "./api";
import { loadImage, type LoadedImage } from "./image-loader";
import { dominantColor, type ImageColor } from "./oklch";

export type { ImageColor } from "./oklch";

/**
 * Dominant colour per image id, sampled in the browser from the thumbnail.
 * `null` = the pixels cannot be read (foreign host, failed image): group it as
 * "Bez koloru". A missing key = not sampled yet.
 */
export type ImageColors = ReadonlyMap<number, ImageColor | null>;

const SAMPLE_SIZE = 28;
/** Samples arrive in bursts; subscribers hear about them in batches. */
const FLUSH_MS = 120;

const EMPTY: ImageColors = new Map();
const sampled = new Map<number, { src: string; color: ImageColor | null }>();
let snapshot: ImageColors = EMPTY;
let flushTimer: number | null = null;
const listeners = new Set<() => void>();

function flush() {
  flushTimer = null;
  snapshot = new Map(Array.from(sampled, ([id, entry]) => [id, entry.color]));
  for (const listener of listeners) listener();
}

function record(id: number, src: string, color: ImageColor | null) {
  sampled.set(id, { src, color });
  if (flushTimer === null) flushTimer = window.setTimeout(flush, FLUSH_MS);
}

let context: CanvasRenderingContext2D | null | undefined;

function readColor(loaded: LoadedImage): ImageColor | null {
  if (loaded.crossOrigin !== "anonymous") return null;
  if (context === undefined) {
    const canvas = document.createElement("canvas");
    canvas.width = SAMPLE_SIZE;
    canvas.height = SAMPLE_SIZE;
    context = canvas.getContext("2d", { willReadFrequently: true });
  }
  if (!context) return null;
  try {
    context.clearRect(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
    context.drawImage(loaded.element, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
    return dominantColor(context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data);
  } catch {
    return null; // tainted canvas
  }
}

/** True when the colour of the image's current thumbnail is already known (or known to be unreadable). */
function hasImageColor(image: Pick<Image, "id" | "thumb_src">): boolean {
  return sampled.get(image.id)?.src === image.thumb_src;
}

/** Samples a thumbnail that has just been decoded. SlideMount calls this for every slide it shows. */
export function sampleImageColor(image: Pick<Image, "id" | "thumb_src">, loaded: LoadedImage) {
  if (!image.thumb_src || hasImageColor(image)) return;
  record(image.id, image.thumb_src, readColor(loaded));
}

/**
 * Makes sure the colour of every given image is known, loading thumbnails that
 * were never shown through the shared 4-slot queue. Results arrive through the
 * store. Aborting `signal` drops what has not arrived yet.
 */
export function requestImageColors(images: readonly Pick<Image, "id" | "thumb_src">[], signal: AbortSignal) {
  let asked = requested.get(signal);
  if (!asked) requested.set(signal, (asked = new Set()));
  for (const image of images) {
    if (asked.has(image.id) || hasImageColor(image)) continue;
    asked.add(image.id);
    void sampleInBackground(image, signal);
  }
}

/** Ids already asked for, per `signal`: a growing list can be passed again and again. */
const requested = new WeakMap<AbortSignal, Set<number>>();

async function sampleInBackground(image: Pick<Image, "id" | "thumb_src">, signal: AbortSignal) {
  const url = mediaUrl(image.thumb_src);
  if (!url || !image.thumb_src) {
    record(image.id, image.thumb_src ?? "", null);
    return;
  }
  try {
    // Behind the slides on the screen, which are sampled as they appear.
    sampleImageColor(image, await loadImage(url, { signal, priority: "low" }));
  } catch {
    if (!signal.aborted) record(image.id, image.thumb_src, null);
  }
}

/** Current colours outside React. */
export function getImageColors(): ImageColors {
  return snapshot;
}

export function subscribeImageColors(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
