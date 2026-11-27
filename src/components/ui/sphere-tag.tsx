import type { Sphere } from "@/lib/types";

const label: Record<Sphere, string> = { praca: "Praca", zycie: "Życie" };

/** Small marker telling which sphere a piece of content belongs to. */
export function SphereTag({
  sphere,
  className = "",
}: {
  sphere: Sphere;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${
        sphere === "praca" ? "bg-work-soft text-work-text" : "bg-life-soft text-life-text"
      } ${className}`}
    >
      <span
        aria-hidden
        className={`size-1.5 rounded-full ${sphere === "praca" ? "bg-work" : "bg-life"}`}
      />
      {label[sphere]}
    </span>
  );
}

/** Text label for a sphere, for use in copy. */
export function sphereLabel(sphere: Sphere) {
  return label[sphere];
}
