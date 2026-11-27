import Link from "next/link";

/** Brand mark: two overlapping rings, work (teal) and life (saffron). */
export function LogoMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <circle cx="12" cy="16" r="8.5" fill="none" stroke="var(--work)" strokeWidth="3.5" />
      <circle cx="20" cy="16" r="8.5" fill="none" stroke="var(--life)" strokeWidth="3.5" />
      {/* Weave: re-draw the work ring's lower arc on top so the rings interlock */}
      <path d="M 20.5 16 A 8.5 8.5 0 0 1 12 24.5" fill="none" stroke="var(--work)" strokeWidth="3.5" />
    </svg>
  );
}

export function Logo({ showWordmark = true }: { showWordmark?: boolean }) {
  return (
    <Link href="/" aria-label="Kinnect, strona główna" className="flex items-center gap-2">
      <LogoMark />
      {showWordmark && (
        <span className="font-display text-[22px] font-bold tracking-[-0.04em] text-ink">
          kinnect
        </span>
      )}
    </Link>
  );
}
