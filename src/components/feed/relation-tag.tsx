import type { User } from "@/lib/types";
import { relationLabel } from "@/components/post/format";

/** Pill telling whether someone is a friend (life), a connection (work) or both. */
export function RelationTag({ user, className = "" }: { user: User; className?: string }) {
  const { relation } = user;
  if (relation === "brak") return null;
  const tone =
    relation === "kontakt"
      ? "bg-work-soft text-work-text"
      : relation === "znajomy"
        ? "bg-life-soft text-life-text"
        : "bg-surface-2 text-ink border border-line";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${tone} ${className}`}
    >
      <span aria-hidden className="flex -space-x-0.5">
        {(relation === "znajomy" || relation === "oba") && (
          <span className="size-1.5 rounded-full bg-life ring-1 ring-surface" />
        )}
        {(relation === "kontakt" || relation === "oba") && (
          <span className="size-1.5 rounded-full bg-work ring-1 ring-surface" />
        )}
      </span>
      {relationLabel(user)}
    </span>
  );
}
