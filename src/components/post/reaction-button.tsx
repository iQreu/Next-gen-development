"use client";

import { ThumbsUp } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import type { ReactionKind } from "@/lib/types";
import { reactionLabels } from "@/lib/data";
import { reactionCircleClass, reactionOrder, reactionStyle } from "./reactions";

const HOVER_OPEN_MS = 450;
const HOVER_CLOSE_MS = 280;
const LONG_PRESS_MS = 420;

interface ReactionButtonProps {
  value: ReactionKind | null;
  onChange: (next: ReactionKind | null) => void;
  /** Extra classes for the trigger (layout inside the action bar). */
  className?: string;
  labelClassName?: string;
}

/**
 * "Reaguj": click toggles "Lubię to"; hovering (mouse), long-pressing (touch)
 * or pressing ArrowUp (keyboard) opens a picker with all six reactions.
 */
export function ReactionButton({
  value,
  onChange,
  className = "",
  labelClassName = "",
}: ReactionButtonProps) {
  const [open, setOpen] = useState(false);
  const pickerId = useId();
  const hintId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressFired = useRef(false);
  const focusOnOpen = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    if (focusOnOpen.current !== null) {
      itemRefs.current[focusOnOpen.current]?.focus();
      focusOnOpen.current = null;
    }
    function onPointerDown(event: globalThis.PointerEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function clearTimer() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }

  function openPicker(withFocus: boolean) {
    clearTimer();
    focusOnOpen.current = withFocus
      ? Math.max(0, value ? reactionOrder.indexOf(value) : 0)
      : null;
    setOpen(true);
  }

  function closePicker(returnFocus = false) {
    clearTimer();
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }

  function choose(kind: ReactionKind, returnFocus: boolean) {
    onChange(kind === value ? null : kind);
    closePicker(returnFocus);
  }

  /* Mouse: open after a short hover, close after leaving both trigger and picker. */
  function onPointerEnter(event: PointerEvent) {
    if (event.pointerType !== "mouse") return;
    clearTimer();
    if (!open) timer.current = setTimeout(() => openPicker(false), HOVER_OPEN_MS);
  }

  function onPointerLeave(event: PointerEvent) {
    if (event.pointerType !== "mouse") return;
    clearTimer();
    if (open) timer.current = setTimeout(() => setOpen(false), HOVER_CLOSE_MS);
  }

  /* Touch: long-press opens the picker instead of toggling. */
  function onTriggerPointerDown(event: PointerEvent) {
    if (event.pointerType === "mouse") return;
    longPressFired.current = false;
    clearTimer();
    timer.current = setTimeout(() => {
      longPressFired.current = true;
      openPicker(false);
    }, LONG_PRESS_MS);
  }

  function onTriggerPointerEnd(event: PointerEvent) {
    if (event.pointerType === "mouse") return;
    if (!longPressFired.current) clearTimer();
  }

  function onTriggerClick() {
    if (longPressFired.current) {
      longPressFired.current = false;
      return;
    }
    clearTimer();
    setOpen(false);
    onChange(value ? null : "lubie");
  }

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      openPicker(true);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      closePicker();
    }
  }

  function onPickerKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const index = itemRefs.current.indexOf(document.activeElement as HTMLButtonElement);
    const move = (to: number) => {
      event.preventDefault();
      itemRefs.current[(to + reactionOrder.length) % reactionOrder.length]?.focus();
    };
    switch (event.key) {
      case "ArrowRight":
        move(index + 1);
        break;
      case "ArrowLeft":
        move(index - 1);
        break;
      case "Home":
        move(0);
        break;
      case "End":
        move(reactionOrder.length - 1);
        break;
      case "Escape":
      case "ArrowDown":
        event.preventDefault();
        event.stopPropagation();
        closePicker(true);
        break;
      case "Tab":
        closePicker();
        break;
    }
  }

  const style = value ? reactionStyle[value] : null;
  const Icon = style?.icon ?? ThumbsUp;
  const label = value ? reactionLabels[value] : "Reaguj";

  return (
    <div
      ref={wrapperRef}
      className="relative flex min-w-0 flex-1"
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-pressed={value !== null}
        aria-label={value ? `Twoja reakcja: ${label}. Kliknij, aby cofnąć` : "Reaguj: Lubię to"}
        aria-describedby={hintId}
        aria-controls={open ? pickerId : undefined}
        aria-keyshortcuts="ArrowUp"
        onClick={onTriggerClick}
        onKeyDown={onTriggerKeyDown}
        onPointerDown={onTriggerPointerDown}
        onPointerUp={onTriggerPointerEnd}
        onPointerCancel={onTriggerPointerEnd}
        onContextMenu={(event) => {
          if (longPressFired.current || timer.current) event.preventDefault();
        }}
        className={`${className} ${style ? style.text : ""} touch-manipulation select-none`}
      >
        <span
          key={value ?? "none"}
          className="inline-flex transition-transform duration-300 ease-out starting:scale-50"
        >
          <Icon
            className="size-[18px] shrink-0"
            fill={value === "lubie" || value === "kocham" ? "currentColor" : "none"}
            aria-hidden
          />
        </span>
        <span className={labelClassName}>{label}</span>
      </button>
      <span id={hintId} className="sr-only">
        Strzałka w górę otwiera wybór reakcji
      </span>

      {open && (
        <div
          id={pickerId}
          role="toolbar"
          aria-label="Wybierz reakcję"
          onKeyDown={onPickerKeyDown}
          className="absolute bottom-full left-0 z-30 mb-2 flex origin-bottom-left gap-1 rounded-full border border-line bg-surface p-1.5 shadow-float transition duration-200 ease-out starting:translate-y-2 starting:scale-90 starting:opacity-0"
        >
          {reactionOrder.map((kind, i) => {
            const { icon: KindIcon } = reactionStyle[kind];
            const selected = kind === value;
            return (
              <button
                key={kind}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                type="button"
                aria-label={reactionLabels[kind]}
                aria-pressed={selected}
                tabIndex={selected || (!value && i === 0) ? 0 : -1}
                onClick={(event) => choose(kind, event.detail === 0)}
                style={{ transitionDelay: `${i * 30}ms` }}
                className="group/reaction relative rounded-full p-0.5 transition duration-200 ease-out starting:translate-y-2 starting:opacity-0"
              >
                <span
                  className={`${reactionCircleClass(kind)} size-9 transition-transform duration-150 group-hover/reaction:-translate-y-1 group-hover/reaction:scale-110 group-focus-visible/reaction:scale-110 ${
                    selected ? "ring-2 ring-ink ring-offset-2 ring-offset-surface" : ""
                  }`}
                >
                  <KindIcon className="size-[18px]" aria-hidden />
                </span>
                <span
                  aria-hidden
                  className="pointer-events-none absolute bottom-full left-1/2 mb-1.5 -translate-x-1/2 rounded-full bg-ink px-2 py-0.5 text-xs font-medium whitespace-nowrap text-surface opacity-0 transition-opacity group-hover/reaction:opacity-100 group-focus-visible/reaction:opacity-100"
                >
                  {reactionLabels[kind]}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
