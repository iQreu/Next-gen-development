import { abortError, createLoadQueue, type EnqueueOptions } from "./load-queue";

/** Max number of images downloading/decoding at the same time (SPEC R4c). */
export const IMAGE_CONCURRENCY = 4;
const LOAD_TIMEOUT_MS = 30_000;

/**
 * Downloads and decodes one image off-DOM. Once decode() resolves, an <img>
 * with the same URL paints immediately from the document's image cache, so the
 * visible element can fade in without a half-loaded frame. Aborting `signal`
 * cancels the download (the queue has already released the slot).
 */
function loadAndDecode(url: string, signal?: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const img = new Image();
    img.decoding = "async";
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
        resolve();
      }
    };
    const onAbort = () => done(abortError());
    const timer = window.setTimeout(() => done(new Error(`Image load timed out: ${url}`)), LOAD_TIMEOUT_MS);
    signal?.addEventListener("abort", onAbort, { once: true });

    img.src = url;
    img.decode().then(
      () => done(),
      () => {
        // decode() can reject for images that still render (some SVGs, huge
        // bitmaps). Treat a loaded bitmap as success, anything else as failure.
        if (img.complete && img.naturalWidth > 0) done();
        else done(new Error(`Image failed to load: ${url}`));
      },
    );
  });
}

const queue = typeof window === "undefined" ? null : createLoadQueue(loadAndDecode, IMAGE_CONCURRENCY);

/** Module-level, shared by every LazyImage on the page. */
export function loadImage(url: string, options?: EnqueueOptions): Promise<void> {
  if (!queue) return Promise.reject(new Error("Images load only in the browser"));
  return queue.enqueue(url, options);
}
