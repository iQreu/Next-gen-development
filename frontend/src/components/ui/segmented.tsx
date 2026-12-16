"use client";

import { useId } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "./icon";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
}

export interface SegmentedProps<T extends string> {
  /** Accessible name of the group, e.g. "Układ slajdów". */
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
}

/** Pick one of a few. Native radios: arrow keys and screen readers work as usual. */
export function Segmented<T extends string>({ label, options, value, onChange, disabled, className }: SegmentedProps<T>) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className={cn("segmented", className)}>
      {options.map((option) => (
        <label key={option.value}>
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            disabled={disabled}
            onChange={() => onChange(option.value)}
          />
          {option.icon && <Icon name={option.icon} size={18} />}
          <span className="segmented-label" data-text={option.label}>
            {option.label}
          </span>
        </label>
      ))}
    </div>
  );
}
