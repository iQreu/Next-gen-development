"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { loadImage } from "@/lib/image-loader";
import { isAbortError } from "@/lib/api";
import { useNearViewport } from "@/lib/viewport";
import { cn } from "@/lib/cn";

export interface LazyImageProps {
  /** Absolute image URL (see mediaUrl()). */
  src: string | null;
  /** Tried once if `src` fails (e.g. full image missing → thumbnail). */
  fallbackSrc?: string | null;
  alt: string;
  /** Classes for the frame (size / aspect ratio live here). */
  className?: string;
  /** Classes for the <img> itself. */
  imgClassName?: string;
  fit?: "cover" | "contain";
  /** Skip the viewport check and jump the load queue (hero / detail image). */
  priority?: boolean;
  /** Offer a retry button in the error state. Keep false inside links. */
  retryable?: boolean;
  /** Text shown when the image cannot be loaded. */
  errorLabel?: string;
}

/**
 * Image that starts downloading only near the viewport (IntersectionObserver,
 * 200px margin), waits for a slot in the shared load queue (max 4 parallel),
 * shows a skeleton meanwhile and fades in after decode().
 */
export function LazyImage(props: LazyImageProps) {
  // Re-key on URL change so all internal state starts fresh.
  return <LazyImageWithFallback key={`${props.src}|${props.fallbackSrc ?? ""}`} {...props} />;
}

function LazyImageWithFallback({ src, fallbackSrc, ...rest }: LazyImageProps) {
  const [useFallback, setUseFallback] = useState(false);
  const canFallBack = Boolean(src) && Boolean(fallbackSrc) && fallbackSrc !== src && !useFallback;
  const current = useFallback || !src ? (fallbackSrc ?? null) : src;
  return (
    <LazyImageCore
      key={current ?? "none"}
      {...rest}
      src={current}
      onFailure={canFallBack ? () => setUseFallback(true) : undefined}
    />
  );
}

type Status = "pending" | "loaded" | "error";

interface CoreProps extends Omit<LazyImageProps, "fallbackSrc"> {
  onFailure?: () => void;
}

function LazyImageCore({
  src,
  alt,
  className,
  imgClassName,
  fit = "cover",
  priority = false,
  retryable = false,
  errorLabel = "Obraz niedostępny",
  onFailure,
}: CoreProps) {
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  const near = useNearViewport(frame, "200px", priority);
  const [status, setStatus] = useState<Status>(src ? "pending" : "error");
  const [developed, setDeveloped] = useState(false);

  const fail = useEffectEvent(() => {
    if (onFailure) onFailure();
    else setStatus("error");
  });

  useEffect(() => {
    if (!src || !near || status !== "pending") return;
    const controller = new AbortController();
    loadImage(src, {
      signal: controller.signal,
      priority: priority ? "high" : "normal",
    }).then(
      () => {
        if (!controller.signal.aborted) setStatus("loaded");
      },
      (error: unknown) => {
        if (!isAbortError(error) && !controller.signal.aborted) fail();
      },
    );
    // Leaving the viewport (or unmounting) drops the job if it has not started.
    return () => controller.abort();
  }, [src, near, status, priority]);

  return (
    <div
      ref={setFrame}
      className={cn("relative overflow-hidden bg-plate", className)}
      data-status={status}
      aria-busy={status === "pending" || undefined}
    >
      {status === "pending" && <div className="skeleton absolute inset-0" aria-hidden="true" />}

      {status === "loaded" && src && (
        // Plain <img>: sources are backend URLs, decoded ahead of time by the load queue.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          decoding="async"
          draggable={false}
          onAnimationEnd={() => setDeveloped(true)}
          className={cn(
            "absolute inset-0 h-full w-full",
            fit === "cover" ? "object-cover" : "object-contain",
            !developed && "animate-develop",
            imgClassName,
          )}
        />
      )}

      {status === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-3 text-center text-caption text-mist">
          <BrokenPlateIcon />
          <span>
            {alt && <span className="sr-only">{alt}: </span>}
            {errorLabel}
          </span>
          {retryable && src && (
            <button
              type="button"
              className="btn btn-quiet mt-1"
              onClick={() => setStatus("pending")}
            >
              Spróbuj ponownie
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function BrokenPlateIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <rect x="3.5" y="5.5" width="21" height="17" rx="1.5" stroke="currentColor" />
      <path d="M3.5 18l6-5 4 3.5 3-2.5 8 6" stroke="currentColor" />
      <path d="M17 5.5l-3 6 3 4-2 6.5" stroke="currentColor" strokeDasharray="2 2" />
    </svg>
  );
}
