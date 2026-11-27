"use client";

import { useEffect, useRef, type ReactNode, type SyntheticEvent } from "react";

interface ModalProps {
  /** Called when the dialog asks to close (Escape, close button). */
  onClose: () => void;
  labelledBy: string;
  className?: string;
  children: ReactNode;
}

/**
 * Native modal <dialog>: the browser traps focus, makes the page inert and
 * handles Escape. Mount it to open, unmount it to close. Focus returns to the
 * element that opened it.
 */
export function Modal({ onClose, labelledBy, className = "", children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;

    if (!dialog.open) dialog.showModal();
    root.style.overflow = "hidden";

    return () => {
      root.style.overflow = previousOverflow;
      if (dialog.open) dialog.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  function handleClose(event: SyntheticEvent<HTMLDialogElement>) {
    // Ignore close events coming from a nested dialog.
    if (event.target === event.currentTarget) onClose();
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onClose={handleClose}
      className={`bg-surface p-0 text-ink backdrop:bg-ink/50 ${className}`}
    >
      {children}
    </dialog>
  );
}
