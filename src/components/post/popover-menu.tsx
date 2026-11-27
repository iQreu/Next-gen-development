"use client";

import type { LucideIcon } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";

export interface MenuItem {
  id: string;
  label: string;
  icon?: LucideIcon;
  /** Custom leading visual, e.g. an avatar. Wins over `icon`. */
  leading?: ReactNode;
  /** Secondary muted line under the label. */
  hint?: string;
  onSelect: () => void;
}

export interface MenuTriggerProps {
  ref: Ref<HTMLButtonElement>;
  id: string;
  "aria-haspopup": "menu";
  "aria-expanded": boolean;
  "aria-controls": string | undefined;
  onClick: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

interface PopoverMenuProps {
  /** Accessible name of the menu. */
  label: string;
  /** Optional visible title rendered above the items. */
  heading?: string;
  items: MenuItem[];
  renderTrigger: (props: MenuTriggerProps) => ReactNode;
  align?: "start" | "end";
  side?: "top" | "bottom";
  className?: string;
}

/**
 * Small keyboard-accessible menu (menu button pattern):
 * Enter/Space/ArrowDown opens, arrows move, Escape closes and returns focus,
 * clicking outside or tabbing away closes.
 */
export function PopoverMenu({
  label,
  heading,
  items,
  renderTrigger,
  align = "end",
  side = "bottom",
  className = "",
}: PopoverMenuProps) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const triggerId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const focusIndex = useRef(0);

  useEffect(() => {
    if (!open) return;
    itemRefs.current[focusIndex.current]?.focus();

    function onPointerDown(event: PointerEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function close(returnFocus: boolean) {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }

  function openAt(index: number) {
    focusIndex.current = index;
    setOpen(true);
  }

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      openAt(0);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      openAt(items.length - 1);
    }
  }

  function onMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const els = itemRefs.current.filter((el): el is HTMLButtonElement => el !== null);
    const index = els.indexOf(document.activeElement as HTMLButtonElement);
    const move = (to: number) => {
      event.preventDefault();
      els[(to + els.length) % els.length]?.focus();
    };
    switch (event.key) {
      case "ArrowDown":
        move(index + 1);
        break;
      case "ArrowUp":
        move(index - 1);
        break;
      case "Home":
        move(0);
        break;
      case "End":
        move(els.length - 1);
        break;
      case "Escape":
        event.preventDefault();
        event.stopPropagation();
        close(true);
        break;
      case "Tab":
        setOpen(false);
        break;
    }
  }

  return (
    <div ref={wrapperRef} className={`relative ${className}`}>
      {renderTrigger({
        ref: triggerRef,
        id: triggerId,
        "aria-haspopup": "menu",
        "aria-expanded": open,
        "aria-controls": open ? menuId : undefined,
        onClick: () => (open ? setOpen(false) : openAt(0)),
        onKeyDown: onTriggerKeyDown,
      })}

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKeyDown}
          className={`absolute z-30 w-60 max-w-[calc(100vw-2rem)] rounded-control border border-line bg-surface p-1.5 shadow-float transition duration-150 ease-out starting:scale-95 starting:opacity-0 ${
            side === "bottom" ? "top-full mt-1.5" : "bottom-full mb-1.5"
          } ${
            align === "end"
              ? `right-0 ${side === "bottom" ? "origin-top-right" : "origin-bottom-right"}`
              : `left-0 ${side === "bottom" ? "origin-top-left" : "origin-bottom-left"}`
          }`}
        >
          {heading && (
            <p aria-hidden className="px-2.5 pt-1.5 pb-1 text-xs font-medium text-muted">
              {heading}
            </p>
          )}
          {items.map((item, i) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                type="button"
                role="menuitem"
                tabIndex={-1}
                onClick={() => {
                  close(true);
                  item.onSelect();
                }}
                className="flex w-full items-center gap-3 rounded-[0.5rem] px-2.5 py-2 text-left text-sm text-ink hover:bg-surface-2 focus-visible:bg-surface-2"
              >
                {item.leading ??
                  (Icon && <Icon className="size-4 shrink-0 text-muted" aria-hidden />)}
                <span className="min-w-0">
                  <span className="block truncate font-medium">{item.label}</span>
                  {item.hint && (
                    <span className="block truncate text-xs text-muted">{item.hint}</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
