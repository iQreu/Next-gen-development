"use client";

import { Briefcase, Layers, Sun } from "lucide-react";
import {
  createContext,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { Mode, Sphere } from "@/lib/types";

const STORAGE_KEY = "kinnect-mode";

interface ModeContextValue {
  mode: Mode;
  setMode: (mode: Mode) => void;
  /** True when content of the given sphere should be shown in the current mode. */
  shows: (sphere: Sphere) => boolean;
}

const ModeContext = createContext<ModeContextValue | null>(null);

function isMode(value: unknown): value is Mode {
  return value === "praca" || value === "zycie" || value === "wszystko";
}

/* Tiny external store so the persisted mode is read without an effect. */
const listeners = new Set<() => void>();
let current: Mode | null = null;

function readMode(): Mode {
  if (current) return current;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    current = isMode(stored) ? stored : "wszystko";
  } catch {
    current = "wszystko"; // Storage unavailable (private mode etc.)
  }
  return current;
}

function writeMode(next: Mode) {
  current = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Ignore persistence errors.
  }
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

/**
 * Holds the global work/life mode and exposes it as `data-mode` on a wrapper,
 * which remaps the --accent* CSS tokens (see globals.css).
 */
export function ModeProvider({ children }: { children: ReactNode }) {
  const mode = useSyncExternalStore(subscribe, readMode, () => "wszystko" as Mode);
  const setMode = writeMode;

  const shows = (sphere: Sphere) => mode === "wszystko" || mode === sphere;

  return (
    <ModeContext.Provider value={{ mode, setMode, shows }}>
      <div data-mode={mode} className="flex min-h-full flex-1 flex-col">
        {children}
      </div>
    </ModeContext.Provider>
  );
}

export function useMode(): ModeContextValue {
  const ctx = useContext(ModeContext);
  if (!ctx) throw new Error("useMode must be used inside <ModeProvider>");
  return ctx;
}

const options: { value: Mode; label: string; icon: typeof Briefcase }[] = [
  { value: "praca", label: "Praca", icon: Briefcase },
  { value: "wszystko", label: "Wszystko", icon: Layers },
  { value: "zycie", label: "Życie", icon: Sun },
];

/**
 * The signature control: a three-position dial between work and life.
 * `compact` hides labels (used on narrow screens).
 */
export function ModeSwitch({ compact = false }: { compact?: boolean }) {
  const { mode, setMode } = useMode();
  const index = options.findIndex((o) => o.value === mode);

  return (
    <div
      role="radiogroup"
      aria-label="Tryb treści"
      className="relative grid grid-cols-3 rounded-full border border-line bg-surface-2 p-1"
    >
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 rounded-full bg-accent transition-transform duration-300 ease-out"
        style={{
          width: "calc((100% - 0.5rem) / 3)",
          transform: `translateX(${index * 100}%)`,
        }}
      />
      {options.map(({ value, label, icon: Icon }) => {
        const active = value === mode;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            onClick={() => setMode(value)}
            className={`relative z-10 flex items-center justify-center gap-1.5 rounded-full font-medium transition-colors ${
              compact ? "h-8 w-9" : "h-8 px-3 text-[13px]"
            } ${active ? "text-on-accent" : "text-muted hover:text-ink"}`}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            {!compact && <span>{label}</span>}
          </button>
        );
      })}
    </div>
  );
}
