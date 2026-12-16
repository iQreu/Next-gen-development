"use client";

import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  size?: "sm" | "md" | "lg";
  /** Block closing (Escape / backdrop) while a request is in flight. */
  busy?: boolean;
}

/**
 * Modal built on the native <dialog>: showModal() makes the page behind it
 * inert, traps Tab inside, closes on Escape and returns focus to the trigger.
 * Children render only while open, so lazily loaded content loads on demand.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  size = "md",
  busy = false,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // Move focus to the preferred control (e.g. the safe "Cancel" button).
      dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // When Next.js hides this route (Activity), close the native dialog so the
  // page is not left inert; the owner resets its own `open` state.
  useLayoutEffect(() => {
    const dialog = ref.current;
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClose={() => {
        // The browser can force-close (e.g. repeated Escape); keep state in sync.
        if (open) onClose();
      }}
      onClick={(event) => {
        // A click on the backdrop targets the <dialog> element itself.
        if (event.target === event.currentTarget && !busy) onClose();
      }}
      className={cn(
        "m-auto max-h-[min(90vh,52rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-lg border border-rule bg-night p-0 text-paper shadow-[0_24px_80px_rgb(3_10_24/0.6)]",
        "open:animate-arrive",
        size === "sm" && "max-w-md",
        size === "md" && "max-w-xl",
        size === "lg" && "max-w-2xl",
      )}
    >
      {open && (
        <div className="p-6 sm:p-7">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2 id={titleId} className="font-display text-h2 font-normal">
                {title}
              </h2>
              {description && (
                <div id={descriptionId} className="mt-2 text-small text-mist">
                  {description}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="-mr-2 -mt-1 rounded p-2 text-mist hover:text-paper"
              aria-label="Zamknij okno"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="1.6" />
              </svg>
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel: string;
  pendingLabel: string;
  pending?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/** In-page confirmation for destructive actions (instead of window.confirm). */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  pendingLabel,
  pending = false,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onClose={onCancel} title={title} size="sm" busy={pending}>
      <div className="text-body text-paper">{message}</div>
      {error && (
        <p role="alert" className="mt-4 text-small text-halpha">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        {/* Safe choice first and focused by default. */}
        <button type="button" className="btn btn-quiet" onClick={onCancel} disabled={pending} data-autofocus>
          Anuluj
        </button>
        <button type="button" className="btn btn-danger-solid" onClick={onConfirm} disabled={pending}>
          {pending ? pendingLabel : confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}
