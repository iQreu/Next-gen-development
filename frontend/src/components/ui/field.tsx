"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon } from "./icon";

interface FieldProps {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  required?: boolean;
  /** Keeps the label for screen readers only (e.g. a search field with a clear context). */
  hideLabel?: boolean;
  /** Classes of the wrapper. */
  className?: string;
}

interface ControlWiring {
  id: string;
  required: boolean | undefined;
  "aria-invalid": true | undefined;
  "aria-describedby": string | undefined;
}

/** Label, hint and error wired to one control. Use the ready-made fields below when you can. */
export function Field({
  label,
  hint,
  error,
  required,
  hideLabel = false,
  className,
  children,
}: FieldProps & { children: (control: ControlWiring) => ReactNode }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : null;
  const errorId = error ? `${id}-error` : null;
  return (
    <div className={className}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "block text-sm font-semibold"}>
        {label}
        {required && !hideLabel && <span className="font-normal text-fg-soft"> (wymagane)</span>}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="mt-0.5 text-sm text-fg-soft">
          {hint}
        </p>
      )}
      <div className={hideLabel ? undefined : "mt-1.5"}>
        {children({
          id,
          required,
          "aria-invalid": error ? true : undefined,
          "aria-describedby": [errorId, hintId].filter(Boolean).join(" ") || undefined,
        })}
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 flex items-start gap-1.5 text-sm font-medium text-danger">
          <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

type Control<T extends "input" | "textarea"> = FieldProps & Omit<ComponentProps<T>, "className" | "id">;

function split<P extends FieldProps>({ label, hint, error, required, hideLabel, className, ...control }: P) {
  return { field: { label, hint, error, required, hideLabel, className }, control };
}

export function TextField(props: Control<"input">) {
  const { field, control } = split(props);
  return <Field {...field}>{(wiring) => <input {...control} {...wiring} className="input" />}</Field>;
}

export function TextAreaField(props: Control<"textarea">) {
  const { field, control } = split(props);
  return <Field {...field}>{(wiring) => <textarea {...control} {...wiring} className="input" />}</Field>;
}

/** Error of a whole form (a failed request), announced when it appears. */
export function FormError({ message, className }: { message: ReactNode; className?: string }) {
  if (!message) return null;
  return (
    <div role="alert" className={cn("flex items-start gap-2 text-sm font-medium text-danger", className)}>
      <Icon name="alert" size={18} className="mt-px shrink-0" />
      <div className="min-w-0">{message}</div>
    </div>
  );
}
