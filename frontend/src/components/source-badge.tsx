import type { SearchSource } from "@/lib/api";
import { cn } from "@/lib/cn";
import { SEARCH_SOURCE_LABELS } from "@/lib/format";

const DOT: Record<SearchSource, string[]> = {
  nasa: ["bg-sodium"],
  database: ["bg-oxygen"],
  "database+nasa": ["bg-oxygen", "bg-sodium"],
  "database-fallback": ["bg-halpha"],
};

const BORDER: Record<SearchSource, string> = {
  nasa: "border-sodium/70",
  database: "border-oxygen/70",
  "database+nasa": "border-oxygen/70",
  "database-fallback": "border-halpha/70",
};

export function SourceDots({ source }: { source: SearchSource }) {
  return (
    <span className="inline-flex -space-x-0.5" aria-hidden="true">
      {DOT[source].map((color) => (
        <span key={color} className={cn("inline-block h-2 w-2 rounded-full ring-2 ring-night", color)} />
      ))}
    </span>
  );
}

/** Where the current results came from: NASA (first query) or the database (cache hit). */
export function SourceBadge({ source, className }: { source: SearchSource; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-caption font-bold text-paper",
        BORDER[source],
        className,
      )}
    >
      <SourceDots source={source} />
      Źródło: {SEARCH_SOURCE_LABELS[source]}
    </span>
  );
}
