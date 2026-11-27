"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";

interface ModalProps {
  label: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}

/**
 * Native <dialog> opened as modal on mount: focus is trapped, Escape closes,
 * clicking the backdrop closes. Render it conditionally.
 */
export function Modal({ label, onClose, children, className = "" }: ModalProps) {
  return (
    <dialog
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      aria-label={label}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className={`m-auto max-h-[calc(100dvh-2rem)] w-[min(400px,calc(100vw-2rem))] overflow-hidden rounded-panel border border-line bg-surface p-0 text-ink shadow-float transition duration-200 ease-out backdrop:bg-ink/55 starting:scale-95 starting:opacity-0 ${className}`}
    >
      {children}
    </dialog>
  );
}

/** Closes the surrounding dialog (so the native focus restore and onClose run). */
export function ModalCloseButton({ className = "" }: { className?: string }) {
  return (
    <button
      type="button"
      aria-label="Zamknij"
      onClick={(event) => event.currentTarget.closest("dialog")?.close()}
      className={`flex size-9 items-center justify-center rounded-full ${className}`}
    >
      <X className="size-5" aria-hidden />
    </button>
  );
}
