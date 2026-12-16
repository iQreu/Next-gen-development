"use client";

import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { IMAGE_FORMS, countLabel } from "@/lib/format";
import { focusMain } from "@/lib/keyboard";
import { clearSelection } from "@/lib/selection";
import { Button, IconButton } from "./button";
import styles from "./desk.module.css";
import { PencilSwatch } from "./pencil-mark";

export interface Notice {
  text: ReactNode;
  /** One follow-up: "Otwórz", "Cofnij". */
  action?: ReactNode;
}

const NOTICE_MS = 8000;

/** Fixed desk at the lower edge of scrolling views: what has just happened and what to do with the marked slides. */
export function Desk({
  notice,
  onDismiss,
  children,
}: {
  notice: Notice | null;
  onDismiss: () => void;
  children?: ReactNode;
}) {
  return (
    <div className={styles.desk}>
      {/* Always in the page, so screen readers hear the message when it appears. */}
      <div role="status" className="contents">
        {notice && <NoticeStrip notice={notice} onDismiss={onDismiss} />}
      </div>
      {children}
    </div>
  );
}

function NoticeStrip({ notice, onDismiss }: { notice: Notice; onDismiss: () => void }) {
  const strip = useRef<HTMLDivElement>(null);
  // Stays while the hand or the keyboard is on it: the follow-up must be reachable.
  const [held, setHeld] = useState(false);
  const dismiss = () => {
    const hadFocus = strip.current?.contains(document.activeElement);
    onDismiss();
    if (hadFocus) focusMain();
  };
  const expire = useEffectEvent(dismiss);
  useEffect(() => {
    if (held) return;
    const timer = window.setTimeout(() => expire(), NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [held, notice]);

  // What was pressed often goes away with the slides it acted on. Then the keyboard goes on from here.
  useEffect(() => {
    // After a dialog has closed and given the focus back, if it could.
    const timer = window.setTimeout(() => {
      const active = document.activeElement;
      if (active === null || active === document.body) strip.current?.focus({ preventScroll: true });
    });
    return () => window.clearTimeout(timer);
  }, [notice]);

  return (
    <div
      ref={strip}
      tabIndex={-1}
      className={styles.notice}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={(event) => setHeld(event.target.matches(":focus-visible"))}
      onBlur={() => setHeld(false)}
    >
      <p>{notice.text}</p>
      <div className="flex items-center gap-1">
        {notice.action}
        <IconButton icon="close" label="Zamknij komunikat" size="sm" onClick={dismiss} />
      </div>
    </div>
  );
}

export interface SelectionBarProps {
  count: number;
  /** How many of them are not in this view: marks live outside of it. */
  hidden?: number;
  /** What can be done with them, the main action last. */
  children: ReactNode;
}

/** Appears with the first mark. Render it always: it also announces the number. */
export function SelectionBar({ count, hidden = 0, children }: SelectionBarProps) {
  const marked = `Zaznaczone: ${countLabel(count, IMAGE_FORMS)}`;
  return (
    <>
      <p role="status" className="sr-only">
        {count > 0 && marked}
      </p>
      {count > 0 && (
        <section className={styles.bar} aria-label="Zaznaczone zdjęcia">
          <p className={styles.count}>
            <PencilSwatch color="var(--pencil)" size={22} />
            <span>
              Zaznaczone: <strong>{countLabel(count, IMAGE_FORMS)}</strong>
              {hidden > 0 && (
                <span className={styles.hidden}>
                  {hidden === count ? "poza tym widokiem" : `${countLabel(hidden, IMAGE_FORMS)} poza tym widokiem`}
                </span>
              )}
            </span>
          </p>
          <div className={styles.actions}>
            <Button
              variant="plain"
              onClick={() => {
                clearSelection();
                focusMain(); // the bar is going away with the button
              }}
            >
              Odznacz wszystko
            </Button>
            {children}
          </div>
        </section>
      )}
    </>
  );
}
