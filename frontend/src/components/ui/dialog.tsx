"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button, IconButton } from "./button";
import { FormError } from "./field";

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  /** Buttons pinned below the scrolling body. */
  footer?: ReactNode;
  /** "window" is centred, "sheet" is a full-height panel at the right edge (full width on a phone). */
  variant?: "window" | "sheet";
  size?: "sm" | "md" | "lg";
  /** Blocks closing (Escape, backdrop, close button) while a request is in flight. */
  busy?: boolean;
}

/**
 * Modal on the native <dialog>: the page behind is inert, Tab stays inside,
 * Escape closes, focus returns to the trigger. Children mount only while open,
 * so their state starts fresh each time. Mark the control that should get
 * focus with `data-autofocus`.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  variant = "window",
  size = "md",
  busy = false,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<Element | null>(null);
  const routeVisible = useRef(false);
  const reopening = useRef(false);
  /** Counts the times the browser closed the dialog by itself. */
  const [forced, setForced] = useState(0);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      // Opened again after the browser closed it: the trigger is the one from the first time.
      if (!reopening.current) triggerRef.current = document.activeElement;
      dialog.showModal();
      dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    }
    reopening.current = false;
    if (!open && dialog.open) {
      dialog.close();
      // The browser restores focus itself, except when the trigger was
      // re-rendered as something else in the meantime.
      const trigger = triggerRef.current;
      if (document.activeElement === document.body && trigger instanceof HTMLElement && trigger.isConnected) {
        trigger.focus();
      }
    }
  }, [open, forced]);

  // When Next.js hides this route (Activity), close the native dialog so the
  // next page is not left inert. The close event below resets the owner.
  useLayoutEffect(() => {
    const dialog = ref.current;
    routeVisible.current = true;
    return () => {
      routeVisible.current = false;
      dialog?.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return; // e.g. a file input inside
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClose={(event) => {
        // Closed by the browser (it does not let a page hold off a repeated
        // Escape) or by hiding the route. The event is async, so ignore it if
        // the dialog has been opened again (Strict Mode re-runs effects).
        const dialog = event.currentTarget;
        if (!open || event.target !== dialog || dialog.open) return;
        if (!busy || !routeVisible.current) onClose();
        if (!routeVisible.current) return;
        // The owner may want to keep it, e.g. to ask about unsaved changes.
        reopening.current = true;
        setForced((count) => count + 1);
      }}
      onMouseDown={(event) => {
        // A press on the backdrop targets the <dialog> element itself. Pressing,
        // not clicking: a text selection that ends outside must not close it.
        if (event.target === event.currentTarget && !busy) onClose();
      }}
      data-size={size}
      className={cn("dialog", variant === "sheet" ? "dialog-sheet" : "dialog-window")}
    >
      {open && (
        <>
          <div className="dialog-head">
            <div className="min-w-0">
              <h2 id={titleId} className="type-wide text-xl">
                {title}
              </h2>
              {description && (
                <div id={descriptionId} className="mt-1.5 text-sm text-fg-soft">
                  {description}
                </div>
              )}
            </div>
            <IconButton icon="close" label="Zamknij" onClick={onClose} disabled={busy} className="-mr-2.5 -mt-1.5" />
          </div>
          <div className="dialog-body">{children}</div>
          {footer && <div className="dialog-foot">{footer}</div>}
        </>
      )}
    </dialog>
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: ReactNode;
  /** Says what happens: "Usuń zdjęcie", not "OK". */
  confirmLabel: string;
  pendingLabel: string;
  pending?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/** In-page confirmation of a destructive action. The safe choice has the focus. */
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
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      busy={pending}
      footer={
        <>
          <Button onClick={onCancel} disabled={pending} data-autofocus="">
            Anuluj
          </Button>
          <Button variant="danger-solid" onClick={onConfirm} pending={pending && pendingLabel}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div>{message}</div>
      <FormError className="mt-4" message={error} />
    </Dialog>
  );
}
