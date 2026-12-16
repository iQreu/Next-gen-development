"use client";

import { useId, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

interface FieldShellProps {
  label: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  className?: string;
}

function describedBy(...ids: Array<string | false | null | undefined>): string | undefined {
  const value = ids.filter(Boolean).join(" ");
  return value || undefined;
}

export function TextField({
  label,
  hint,
  error,
  required,
  className,
  ...input
}: FieldShellProps & Omit<InputHTMLAttributes<HTMLInputElement>, "className">) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-small font-bold text-paper">
        {label}
        {required ? <span className="text-mist"> (wymagane)</span> : null}
      </label>
      {hint && (
        <p id={hintId} className="mt-0.5 text-caption text-mist">
          {hint}
        </p>
      )}
      <input
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(hint && hintId, error && errorId)}
        className="field mt-1.5"
        {...input}
      />
      {error && (
        <p id={errorId} className="mt-1 text-caption text-halpha">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextAreaField({
  label,
  hint,
  error,
  required,
  className,
  ...textarea
}: FieldShellProps & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className">) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-small font-bold text-paper">
        {label}
        {required ? <span className="text-mist"> (wymagane)</span> : null}
      </label>
      {hint && (
        <p id={hintId} className="mt-0.5 text-caption text-mist">
          {hint}
        </p>
      )}
      <textarea
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(hint && hintId, error && errorId)}
        className={cn("field mt-1.5 min-h-28 resize-y")}
        {...textarea}
      />
      {error && (
        <p id={errorId} className="mt-1 text-caption text-halpha">
          {error}
        </p>
      )}
    </div>
  );
}

export function FormError({ message, className }: { message: string | null | undefined; className?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className={cn("border-l-2 border-halpha pl-3 text-small text-paper", className)}>
      {message}
    </p>
  );
}

export function FormSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Wczytywanie formularza" className="space-y-5">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i}>
          <div className="skeleton h-3 w-28 rounded-[1px]" />
          <div className="skeleton mt-2 h-10 w-full rounded-md" />
        </div>
      ))}
    </div>
  );
}

// --- value helpers shared by the image forms --------------------------------

export function parseKeywords(text: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of text.split(/[,\n]/)) {
    const keyword = raw.trim();
    const key = keyword.toLowerCase();
    if (keyword && !seen.has(key)) {
      seen.add(key);
      result.push(keyword);
    }
  }
  return result;
}

/** "2015-07-14T00:00:00Z" → "2015-07-14" for <input type="date">. */
export function isoToDateInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(iso);
  return match ? match[1] : "";
}

/** "2015-07-14" → "2015-07-14T00:00:00Z"; empty → null. */
export function dateInputToIso(value: string): string | null {
  return value ? `${value}T00:00:00Z` : null;
}

export function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}
