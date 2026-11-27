"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

export interface MenuItem {
  id: string;
  /** Accessible text of the item; also rendered when `content` is not given. */
  label: string;
  content?: ReactNode;
  onSelect: () => void;
}

function menuItems(menu: HTMLElement | null) {
  return Array.from(menu?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
}

interface MenuProps {
  /** Accessible name of the icon-only trigger. */
  label: string;
  icon: ReactNode;
  items: MenuItem[];
  /** Optional visible heading above the items. */
  heading?: string;
  align?: "start" | "end";
  className?: string;
  triggerClassName?: string;
  menuClassName?: string;
}

/**
 * Small keyboard-operable popover menu: Enter/Space or ArrowDown opens it and
 * focuses the first item, arrows move, Escape closes and returns focus.
 */
export function Menu({
  label,
  icon,
  items,
  heading,
  align = "end",
  className = "",
  triggerClassName = "",
  menuClassName = "",
}: MenuProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const headingId = useId();

  useEffect(() => {
    if (!open) return;
    menuItems(menuRef.current)[0]?.focus();
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function close(returnFocus: boolean) {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }

  function onMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const elements = menuItems(menuRef.current);
    const index = elements.indexOf(document.activeElement as HTMLElement);
    let next: number | null = null;
    switch (event.key) {
      case "Escape":
        event.preventDefault();
        event.stopPropagation();
        close(true);
        return;
      case "Tab":
        setOpen(false);
        return;
      case "ArrowDown":
        next = (index + 1) % elements.length;
        break;
      case "ArrowUp":
        next = (index - 1 + elements.length) % elements.length;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = elements.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    elements[next]?.focus();
  }

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className={`inline-flex size-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink ${
          open ? "bg-surface-2 text-ink" : ""
        } ${triggerClassName}`}
      >
        {icon}
      </button>

      {open && (
        <div
          className={`absolute top-full z-30 mt-1 min-w-60 rounded-control border border-line bg-surface p-1 shadow-float ${
            align === "end" ? "right-0" : "left-0"
          } ${menuClassName}`}
        >
          {heading && (
            <p id={headingId} className="px-3 pt-2 pb-1 text-xs font-medium text-muted">
              {heading}
            </p>
          )}
          <div
            ref={menuRef}
            id={menuId}
            role="menu"
            aria-label={heading ? undefined : label}
            aria-labelledby={heading ? headingId : undefined}
            onKeyDown={onMenuKeyDown}
          >
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                tabIndex={-1}
                aria-label={item.content ? item.label : undefined}
                onClick={() => {
                  item.onSelect();
                  close(true);
                }}
                className="flex w-full items-center gap-3 rounded-[0.5rem] px-3 py-2 text-left text-sm text-ink transition-colors hover:bg-surface-2 focus-visible:bg-surface-2"
              >
                {item.content ?? item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
