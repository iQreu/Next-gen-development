"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export interface MenuItem {
  label: string;
  icon?: LucideIcon;
  danger?: boolean;
  onSelect: () => void;
}

/**
 * Button that opens a small action menu.
 * Keyboard: arrows/Home/End move between items, Escape closes and returns focus, Tab closes.
 */
export function MenuButton({
  label,
  items,
  children,
  className,
  align = "end",
}: {
  /** Accessible name of the trigger (used as aria-label when the trigger is icon-only). */
  label: string;
  items: MenuItem[];
  /** Visible trigger content. */
  children: ReactNode;
  className: string;
  align?: "start" | "end";
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Focus the first item when the menu opens.
  useEffect(() => {
    if (open) itemRefs.current[0]?.focus();
  }, [open]);

  // Close on outside pointer down.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function close(restoreFocus: boolean) {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }

  function onMenuKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    const nodes = itemRefs.current.filter(Boolean) as HTMLButtonElement[];
    const index = nodes.indexOf(document.activeElement as HTMLButtonElement);
    const focusAt = (i: number) => nodes[(i + nodes.length) % nodes.length]?.focus();

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        focusAt(index + 1);
        break;
      case "ArrowUp":
        event.preventDefault();
        focusAt(index - 1);
        break;
      case "Home":
        event.preventDefault();
        focusAt(0);
        break;
      case "End":
        event.preventDefault();
        focusAt(nodes.length - 1);
        break;
      case "Escape":
        event.preventDefault();
        close(true);
        break;
      case "Tab":
        close(false);
        break;
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={label}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className={className}
      >
        {children}
      </button>

      {open && (
        <ul
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKeyDown}
          className={`absolute top-full z-30 mt-2 min-w-56 rounded-control border border-line bg-surface py-1 shadow-float ${
            align === "end" ? "right-0" : "left-0"
          }`}
        >
          {items.map(({ label: itemLabel, icon: Icon, danger, onSelect }, i) => (
            <li key={itemLabel} role="none">
              <button
                ref={(node) => {
                  itemRefs.current[i] = node;
                }}
                type="button"
                role="menuitem"
                tabIndex={-1}
                onClick={() => {
                  close(true);
                  onSelect();
                }}
                className={`flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm hover:bg-surface-2 focus-visible:bg-surface-2 ${
                  danger ? "text-danger" : "text-ink"
                }`}
              >
                {Icon && <Icon className="size-4 shrink-0" aria-hidden />}
                {itemLabel}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
