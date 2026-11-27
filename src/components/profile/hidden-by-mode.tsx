"use client";

import { EyeOff } from "lucide-react";
import { plural } from "@/lib/profile-data";
import { useMode } from "@/components/mode";

/**
 * Tells the viewer that the global mode is hiding part of this list,
 * with a one-click way back to the balanced view.
 */
export function HiddenByMode({ count, forms }: { count: number; forms: [string, string, string] }) {
  const { mode, setMode } = useMode();
  if (count === 0 || mode === "wszystko") return null;

  const what = mode === "praca" ? "treści z życia prywatnego" : "treści zawodowe";
  const modeName = mode === "praca" ? "Praca" : "Życie";

  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-control bg-accent-soft px-3 py-2 text-sm">
      <EyeOff className="size-4 shrink-0 text-accent-text" aria-hidden />
      <span>
        Tryb {modeName} ukrywa {what} ({count} {plural(count, forms)}).
      </span>
      <button
        type="button"
        onClick={() => setMode("wszystko")}
        className="font-medium text-accent-text underline underline-offset-2"
      >
        Pokaż wszystko
      </button>
    </div>
  );
}
