"use client";

import type { ReactNode } from "react";
import { API_URL, ApiError, NetworkError } from "@/lib/api";
import { cn } from "@/lib/cn";
import { errorMessage } from "@/lib/errors";
import { Button } from "./button";
import { Icon } from "./icon";
import type { SlidePrint } from "./slide-mount";

/** A mount with no film in it: the picture for "nothing here". */
export function EmptyMount({ className }: { className?: string }) {
  return (
    <div className={cn("-rotate-3", className)} aria-hidden="true">
      <div className="slide" data-status="error" data-print="none">
        <div className="slide-card">
          <div className="slide-stage">
            <div className="slide-window" />
          </div>
        </div>
      </div>
    </div>
  );
}

interface StateProps {
  title: string;
  /** What happened and what to do next. */
  children?: ReactNode;
  action?: ReactNode;
  /** Makes it the whole view: page padding and an <h1>. */
  page?: boolean;
  className?: string;
}

function StateLayout({ title, children, action, page = false, className, picture, ...rest }: StateProps & {
  picture: ReactNode;
  role?: "alert" | "status";
}) {
  const Heading = page ? "h1" : "h2";
  return (
    <div className={cn("flex flex-col items-start gap-6 sm:flex-row sm:gap-8", page ? "page" : "py-6", className)} {...rest}>
      {picture}
      <div className="min-w-0 max-w-[38rem]">
        <Heading className={cn("type-wide", page ? "text-3xl" : "text-2xl")}>{title}</Heading>
        {children && <div className={cn("text-fg-soft", page ? "mt-3 text-lg" : "mt-2")}>{children}</div>}
        {action && <div className="mt-5 flex flex-wrap gap-3">{action}</div>}
      </div>
    </div>
  );
}

/** Nothing to show, and what to do about it. */
export function EmptyState(props: StateProps) {
  return (
    <StateLayout {...props} picture={<EmptyMount className={cn("shrink-0", props.page ? "w-32 sm:w-40" : "w-24")} />} />
  );
}

export interface ErrorStateProps {
  error: unknown;
  /** What failed, e.g. "Nie udało się wczytać biblioteki". */
  title?: string;
  onRetry?: () => void;
  retrying?: boolean;
  /** Shown instead for a 404, as an empty state. */
  notFound?: { title: string; body: ReactNode; action?: ReactNode };
  page?: boolean;
  className?: string;
}

/** Failed request: what happened (the backend's `detail`) and a retry. Covers "backend is down" and 404. */
export function ErrorState({
  error,
  title = "Nie udało się wczytać danych",
  onRetry,
  retrying = false,
  notFound,
  page,
  className,
}: ErrorStateProps) {
  if (notFound && error instanceof ApiError && error.status === 404) {
    return (
      <EmptyState title={notFound.title} action={notFound.action} page={page} className={className}>
        {notFound.body}
      </EmptyState>
    );
  }
  const unreachable = error instanceof NetworkError;
  return (
    <StateLayout
      role="alert"
      title={title}
      page={page}
      className={className}
      picture={<Icon name="alert" size={page ? 40 : 28} strokeWidth={1.3} className="mt-0.5 shrink-0 text-danger" />}
      action={
        onRetry && (
          <Button icon="refresh" onClick={onRetry} pending={retrying && "Wczytywanie…"}>
            Spróbuj ponownie
          </Button>
        )
      }
    >
      {unreachable ? (
        <p>
          {errorMessage(error)} Sprawdź, czy backend działa pod adresem{" "}
          <span className="text-fg [overflow-wrap:anywhere]">{API_URL}</span>.
        </p>
      ) : (
        <p>{errorMessage(error)}</p>
      )}
    </StateLayout>
  );
}

/** One line of "working on it" for small areas. Grids of slides show undeveloped mounts instead. */
export function LoadingNote({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p role="status" className={cn("py-4 text-fg-soft", className)}>
      {children}
    </p>
  );
}

/** Undeveloped slide, the placeholder while a list loads. `print` keeps room for the text that will come. */
export function SlidePlaceholder({ print = "title" }: { print?: SlidePrint }) {
  return (
    <div className="slide" data-status="pending" data-print={print} aria-hidden="true">
      <div className="slide-card">
        <div className="slide-stage">
          <div className="slide-window" />
        </div>
      </div>
    </div>
  );
}
