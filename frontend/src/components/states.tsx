"use client";

import type { ReactNode } from "react";
import { API_URL, ApiError, NetworkError } from "@/lib/api";
import { cn } from "@/lib/cn";

/** Readable Polish message for any error thrown by the API client. */
export function errorMessage(error: unknown): string {
  if (error instanceof NetworkError) return error.message;
  if (error instanceof ApiError) return error.detail;
  if (error instanceof Error && error.message) return error.message;
  return "Wystąpił nieoczekiwany błąd.";
}

export function isUnreachable(error: unknown): boolean {
  return error instanceof NetworkError;
}

export function LoadingState({ label, className }: { label: string; className?: string }) {
  return (
    <div role="status" className={cn("flex items-center gap-3 py-10 text-mist", className)}>
      <span className="relative block h-1.5 w-16 overflow-hidden rounded-[1px] bg-plate" aria-hidden="true">
        <span className="skeleton absolute inset-0" />
      </span>
      <span className="text-small">{label}</span>
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
  className,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("max-w-xl border-l-2 border-rule py-6 pl-6", className)}>
      <h2 className="font-display text-h2 font-light">{title}</h2>
      {children && <div className="mt-2 text-mist">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function UnreachableNotice({ onRetry, compact = false }: { onRetry?: () => void; compact?: boolean }) {
  return (
    <div role="alert" className={cn("max-w-xl border-l-2 border-halpha pl-6", compact ? "py-3" : "py-6")}>
      <h2 className={cn("font-display font-light", compact ? "text-h3" : "text-h2")}>
        Brak połączenia z serwerem API
      </h2>
      <p className="mt-2 text-mist">
        Frontend nie może połączyć się z backendem pod adresem{" "}
        <span className="text-paper">{API_URL}</span>. Uruchom backend FastAPI pod tym adresem i spróbuj
        ponownie.
      </p>
      {onRetry && (
        <button type="button" className="btn btn-quiet mt-4" onClick={onRetry}>
          Spróbuj ponownie
        </button>
      )}
    </div>
  );
}

export function ErrorState({
  error,
  title = "Nie udało się wczytać danych",
  onRetry,
  notFound,
  compact = false,
}: {
  error: unknown;
  title?: string;
  onRetry?: () => void;
  /** Shown instead of the generic message for 404 responses. */
  notFound?: { title: string; body: ReactNode; action?: ReactNode };
  compact?: boolean;
}) {
  if (isUnreachable(error)) return <UnreachableNotice onRetry={onRetry} compact={compact} />;
  if (notFound && error instanceof ApiError && error.status === 404) {
    return (
      <EmptyState title={notFound.title} action={notFound.action}>
        {notFound.body}
      </EmptyState>
    );
  }
  return (
    <div role="alert" className={cn("max-w-xl border-l-2 border-halpha pl-6", compact ? "py-3" : "py-6")}>
      <h2 className={cn("font-display font-light", compact ? "text-h3" : "text-h2")}>{title}</h2>
      <p className="mt-2 text-mist">{errorMessage(error)}</p>
      {onRetry && (
        <button type="button" className="btn btn-quiet mt-4" onClick={onRetry}>
          Spróbuj ponownie
        </button>
      )}
    </div>
  );
}
