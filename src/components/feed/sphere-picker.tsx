"use client";

import { Briefcase, Sun } from "lucide-react";
import type { Sphere } from "@/lib/types";

const options: { value: Sphere; label: string; icon: typeof Sun; on: string }[] = [
  { value: "praca", label: "Praca", icon: Briefcase, on: "has-checked:bg-work has-checked:text-on-work" },
  { value: "zycie", label: "Życie", icon: Sun, on: "has-checked:bg-life has-checked:text-on-life" },
];

/** Segmented Praca / Życie choice built on native radios (arrow keys work). */
export function SpherePicker({
  name,
  value,
  onChange,
  legend = "Sfera",
}: {
  name: string;
  value: Sphere;
  onChange: (sphere: Sphere) => void;
  legend?: string;
}) {
  return (
    <fieldset className="inline-flex rounded-full border border-line bg-surface-2 p-0.5">
      <legend className="sr-only">{legend}</legend>
      {options.map(({ value: option, label, icon: Icon, on }) => (
        <label
          key={option}
          className={`flex h-7 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-muted transition-colors hover:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent ${on}`}
        >
          <input
            type="radio"
            name={name}
            value={option}
            checked={value === option}
            onChange={() => onChange(option)}
            className="sr-only"
          />
          <Icon className="size-3.5" aria-hidden />
          {label}
        </label>
      ))}
    </fieldset>
  );
}
