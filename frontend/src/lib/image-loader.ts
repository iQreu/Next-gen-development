import { API_URL } from "./api";
import { abortError, createLoadQueue, type EnqueueOptions } from "./load-queue";

/** Max number of images downloading/decoding at the same time (SPEC R4c). */
const IMAGE_CONCURRENCY = 4;
const LOAD_TIMEOUT_MS = 30_000;

/** A decoded image. Render it with exactly this `src` and `crossOrigin` to reuse the decoded bitmap. */
export interface LoadedImage {
  src: string;
  /** "anonymous" means the pixels can be read through a canvas. */
  crossOrigin: "anonymous" | undefined;
  width: number;
  height: number;
  /** The off-DOM element that was decoded. */
  element: HTMLImageElement;
}

/**
 * Images we proxy are fetched with CORS so their colour can be sampled. The
 * extra parameter (ignored by the backend) keeps that response apart from a
 * copy cached earlier by a plain request, which has no CORS headers and would
 * make the browser reject the image.
 */
function corsUrl(url: string): string | null {
  if (!url.startsWith(`${API_URL}/`)) return null;
  return `${url}${url.includes("?") ? "&" : "?"}cors=1`;
}

function decode(src: string, crossOrigin: "anonymous" | undefined, signal?: AbortSignal): Promise<LoadedImage> {
  return new Promise<LoadedImage>((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const img = new Image();
    img.decoding = "async";
    if (crossOrigin) img.crossOrigin = crossOrigin;
    let finished = false;

    const done = (error?: Error) => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      if (error) {
        img.src = ""; // stops an unfinished download
        reject(error);
      } else {
        resolve({ src, crossOrigin, width: img.naturalWidth, height: img.naturalHeight, element: img });
      }
    };
    const onAbort = () => done(abortError());
    const timer = window.setTimeout(() => done(new TimeoutError(src)), LOAD_TIMEOUT_MS);
    signal?.addEventListener("abort", onAbort, { once: true });

    img.src = src;
    img.decode().then(
      () => done(),
      () => {
        // decode() can reject for images that still render (some SVGs, huge
        // bitmaps). Treat a loaded bitmap as success, anything else as failure.
        if (img.complete && img.naturalWidth > 0) done();
        else done(new Error(`Image failed to load: ${src}`));
      },
    );
  });
}

class TimeoutError extends Error {
  constructor(src: string) {
    super(`Image load timed out: ${src}`);
    this.name = "TimeoutError";
  }
}

/**
 * Downloads and decodes one image off-DOM. Once it resolves, an <img> with the
 * same URL paints immediately from the document's image cache, so the visible
 * element can fade in without a half-loaded frame. Aborting `signal` cancels
 * the download (the queue has already released the slot).
 */
async function loadAndDecode(url: string, signal?: AbortSignal): Promise<LoadedImage> {
  const readable = corsUrl(url);
  if (readable) {
    try {
      return await decode(readable, "anonymous", signal);
    } catch (error) {
      if (signal?.aborted || error instanceof TimeoutError) throw error;
      // The backend redirects entries from foreign hosts to the original, which
      // usually forbids CORS. Show those without access to their pixels.
    }
  }
  return decode(url, undefined, signal);
}

const queue = typeof window === "undefined" ? null : createLoadQueue<LoadedImage>(loadAndDecode, IMAGE_CONCURRENCY);

// What has already been loaded in this session, without the bitmaps. Lets a
// slide that was unmounted by virtualization come back without a blank frame.
export type KnownImage = Omit<LoadedImage, "element">;
const known = new Map<string, KnownImage>();

/** Size and final URL of an image loaded earlier in this session. */
export function getKnownImage(url: string | null | undefined): KnownImage | undefined {
  return url ? known.get(url) : undefined;
}

/** Forget a loaded image, e.g. after its element reported an error. */
export function forgetImage(url: string) {
  known.delete(url);
}

/** Module-level queue shared by every image on the page: at most 4 at once. */
export async function loadImage(url: string, options?: EnqueueOptions): Promise<LoadedImage> {
  if (!queue) throw new Error("Images load only in the browser");
  const loaded = await queue.enqueue(url, options);
  known.set(url, {
    src: loaded.src,
    crossOrigin: loaded.crossOrigin,
    width: loaded.width,
    height: loaded.height,
  });
  return loaded;
}
