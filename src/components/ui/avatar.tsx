import type { CSSProperties } from "react";

const sizes = {
  xs: "size-6 text-[10px]",
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-14 text-lg",
  xl: "size-24 text-3xl",
  "2xl": "size-36 text-5xl",
} as const;

export type AvatarSize = keyof typeof sizes;

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

interface AvatarProps {
  name: string;
  hue: number;
  size?: AvatarSize;
  /** People are round, organisations (companies, groups) are rounded squares. */
  shape?: "person" | "org";
  online?: boolean;
  className?: string;
}

/** Initials avatar tinted by hue. No external images needed. */
export function Avatar({
  name,
  hue,
  size = "md",
  shape = "person",
  online,
  className = "",
}: AvatarProps) {
  return (
    <span className={`relative inline-flex shrink-0 ${className}`}>
      <span
        role="img"
        aria-label={online ? `${name}, teraz online` : name}
        style={{ "--h": hue } as CSSProperties}
        className={`avatar-tint inline-flex items-center justify-center font-display font-semibold select-none ${
          sizes[size]
        } ${shape === "person" ? "rounded-full" : "rounded-[28%]"}`}
      >
        {initials(name)}
      </span>
      {online && (
        <span
          aria-hidden
          className="absolute right-[3%] bottom-[3%] size-[min(28%,1.375rem)] min-h-2 min-w-2 rounded-full border-2 border-surface bg-work"
        />
      )}
    </span>
  );
}
