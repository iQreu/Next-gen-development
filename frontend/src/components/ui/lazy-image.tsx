"use client";

import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { isAbortError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { forgetImage, getKnownImage, loadImage, type KnownImage, type LoadedImage } from "@/lib/image-loader";
import { useNearViewport } from "@/lib/viewport";
import { Button } from "./button";

export type ImageStatus = "pending" | "loaded" | "error";

export interface LazyImageProps {
  /** Absolute image URL, see mediaUrl(). */
  src: string | null;
  /** Tried once if `src` fails (e.g. no full-size file: use the thumbnail). */
  fallbackSrc?: string | null;
  /** A smaller file that is already here (the thumbnail under the projection), shown while `src` loads. */
  preview?: KnownImage | null;
  alt: string;
  fit?: "cover" | "contain";
  /** Skips the viewport check and jumps the load queue (the projected image). */
  priority?: boolean;
  /** Skips the viewport check only; the image still waits its turn. For parents that mount just what is visible. */
  eager?: boolean;
  /**
   * Called with the decoded image: natural size, and an element whose pixels
   * can be read if `crossOrigin` is set. `from` is the address that was asked
   * for: `src` or `fallbackSrc`.
   */
  onLoad?: (loaded: LoadedImage, from: string) => void;
  onStatusChange?: (status: ImageStatus) => void;
  /** Replaces the default error note. `null` shows nothing. */
  renderError?: ((retry: () => void) => ReactNode) | null;
  /** The frame. Give it a size here: it does not take one from the image. */
  className?: string;
  imgClassName?: string;
}

/**
 * Image that starts downloading only near the viewport (200 px), waits for one
 * of 4 slots in the shared queue, fades in once decoded and releases its slot
 * when it leaves. An image loaded earlier in the session appears at once.
 * The frame is transparent while pending; put `bg-film` on it if it needs one.
 */
export function LazyImage(props: LazyImageProps) {
  // Re-key on URL change so all internal state starts fresh.
  return <WithFallback key={`${props.src}|${props.fallbackSrc ?? ""}`} {...props} />;
}

function WithFallback({ src, fallbackSrc, ...rest }: LazyImageProps) {
  const [failed, setFailed] = useState(false);
  const canFallBack = Boolean(src && fallbackSrc && fallbackSrc !== src && !failed);
  const current = failed || !src ? (fallbackSrc ?? null) : src;
  return (
    <Core
      key={current ?? "none"}
      {...rest}
      src={current}
      onFailure={canFallBack ? () => setFailed(true) : undefined}
    />
  );
}

interface CoreProps extends Omit<LazyImageProps, "fallbackSrc"> {
  onFailure?: () => void;
}

function Core({
  src,
  preview,
  alt,
  fit = "cover",
  priority = false,
  eager = false,
  onLoad,
  onStatusChange,
  renderError,
  className,
  imgClassName,
  onFailure,
}: CoreProps) {
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  const near = useNearViewport(frame, "200px", priority || eager);
  const [image, setImage] = useState<KnownImage | null>(() => getKnownImage(src) ?? null);
  const [failed, setFailed] = useState(!src);
  const [fresh, setFresh] = useState(false);
  const status: ImageStatus = failed ? "error" : image ? "loaded" : "pending";

  const reportStatus = useEffectEvent((next: ImageStatus) => onStatusChange?.(next));
  useEffect(() => reportStatus(status), [status]);

  const succeed = useEffectEvent((loaded: LoadedImage, from: string) => {
    setImage(loaded);
    setFresh(true);
    onLoad?.(loaded, from);
  });
  const fail = useEffectEvent(() => {
    if (onFailure) onFailure();
    else setFailed(true);
  });

  useEffect(() => {
    if (!src || !near || status !== "pending") return;
    const controller = new AbortController();
    loadImage(src, { signal: controller.signal, priority: priority ? "high" : "normal" }).then(
      (loaded) => {
        if (!controller.signal.aborted) succeed(loaded, src);
      },
      (error: unknown) => {
        if (!isAbortError(error) && !controller.signal.aborted) fail();
      },
    );
    // Leaving the viewport, hiding the route or unmounting frees the slot.
    return () => controller.abort();
  }, [src, near, status, priority]);

  const retry = () => setFailed(false);
  const imgClass = cn(fit === "cover" ? "object-cover" : "object-contain", imgClassName);

  return (
    <div
      ref={setFrame}
      className={cn("lazy-image", className)}
      data-status={status}
      aria-busy={status === "pending" || undefined}
    >
      {/* Plain <img>: backend URLs, already decoded by the load queue. */}
      {preview && (status === "pending" || fresh) && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview.src} crossOrigin={preview.crossOrigin} alt="" draggable={false} className={imgClass} />
      )}
      {image && !failed && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image.src}
          crossOrigin={image.crossOrigin}
          alt={alt}
          decoding="async"
          draggable={false}
          data-fresh={fresh ? "" : undefined}
          onAnimationEnd={() => setFresh(false)}
          onError={() => {
            // Known from before, but gone from the browser cache: load it again.
            if (src) forgetImage(src);
            setImage(null);
          }}
          className={imgClass}
        />
      )}
      {status === "error" &&
        (renderError !== undefined ? (
          renderError?.(retry)
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center text-sm text-fg-soft">
            <p>
              {alt && <span className="sr-only">{alt}: </span>}
              Nie udało się wczytać zdjęcia.
            </p>
            {src && (
              <Button size="sm" onClick={retry}>
                Spróbuj ponownie
              </Button>
            )}
          </div>
        ))}
    </div>
  );
}
