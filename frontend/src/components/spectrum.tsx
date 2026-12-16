"use client";

import { useId, type CSSProperties } from "react";
import { cn } from "@/lib/cn";

/**
 * The ScienceNet signature: a visible-light spectrum (380-700 nm) crossed by
 * the dark Fraunhofer absorption lines of the Sun. Used as the brand rule under
 * the header and as the progress indicator of the streamed search.
 */

const MIN_NM = 380;
const MAX_NM = 700;

const STOPS: Array<[nm: number, color: string]> = [
  [380, "#5b2a86"],
  [410, "#6a3fd1"],
  [440, "#3f5bff"],
  [470, "#2a9cff"],
  [495, "#22c7c7"],
  [510, "#3ad98a"],
  [540, "#9be04a"],
  [570, "#f2e24a"],
  [590, "#ffbf3c"],
  [620, "#ff8a3a"],
  [650, "#f0503f"],
  [680, "#b8303c"],
  [700, "#7a1f33"],
];

// Fraunhofer lines: K, H, G, F, b, E, D (doublet), C, B. Width in nm.
const LINES: Array<[nm: number, width: number]> = [
  [393.4, 1.6],
  [396.8, 1.6],
  [430.8, 1],
  [486.1, 1.3],
  [517.8, 1.2],
  [527.0, 0.8],
  [589.0, 0.9],
  [589.6, 0.9],
  [656.3, 1.6],
  [686.7, 1],
];

function SpectrumSvg({ className, style }: { className?: string; style?: CSSProperties }) {
  const id = useId();
  const gradientId = `${id}-spectrum`;
  return (
    <svg
      className={className}
      style={style}
      viewBox={`${MIN_NM} 0 ${MAX_NM - MIN_NM} 10`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" x2="1" y1="0" y2="0">
          {STOPS.map(([nm, color]) => (
            <stop key={nm} offset={(nm - MIN_NM) / (MAX_NM - MIN_NM)} stopColor={color} />
          ))}
        </linearGradient>
      </defs>
      <rect x={MIN_NM} y="0" width={MAX_NM - MIN_NM} height="10" fill={`url(#${gradientId})`} />
      {LINES.map(([nm, width]) => (
        <rect
          key={nm}
          x={nm - width / 2}
          y="0"
          width={width}
          height="10"
          style={{ fill: "var(--color-night)" }}
          opacity={0.9}
        />
      ))}
    </svg>
  );
}

export function SpectrumRule({ className }: { className?: string }) {
  return <SpectrumSvg className={cn("block h-[3px] w-full", className)} />;
}

export function SpectrumMark({ className }: { className?: string }) {
  return <SpectrumSvg className={cn("block h-2 w-7 rounded-[1px]", className)} />;
}

export interface SpectrumProgressProps {
  /** 0..1, or null for an indeterminate sweep. */
  value: number | null;
  label: string;
  className?: string;
}

/** Progress bar: the spectrum "exposes" from violet to red as results arrive. */
export function SpectrumProgress({ value, label, className }: SpectrumProgressProps) {
  const clamped = value === null ? null : Math.min(1, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped === null ? undefined : Math.round(clamped * 100)}
      className={cn("relative h-1.5 w-full overflow-hidden rounded-[1px]", className)}
    >
      <SpectrumSvg className="absolute inset-0 h-full w-full opacity-20" />
      <SpectrumSvg
        className={cn(
          "absolute inset-0 h-full w-full",
          clamped === null
            ? "animate-sweep"
            : "transition-[clip-path] duration-200 ease-out",
        )}
        style={clamped === null ? undefined : { clipPath: `inset(0 ${(1 - clamped) * 100}% 0 0)` }}
      />
    </div>
  );
}
