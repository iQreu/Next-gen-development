"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { formatNumber } from "@/lib/format";
import { isTyping } from "@/lib/keyboard";
import { returnToSlide } from "@/lib/navigation";
import type { Neighbours } from "@/lib/sequence";
import styles from "./projection.module.css";

interface ProjectorBarProps {
  id: number | null;
  returnHref: string;
  /** Name of the sequence the photo belongs to, or null for a photo opened on its own. */
  place: string | null;
  neighbours: Neighbours;
  /** Length of the sequence, with photos that are not loaded yet. */
  total: number;
}

/** The remote: light on, previous, next. Always at the bottom edge, within reach of a thumb. */
export function ProjectorBar({ id, returnHref, place, neighbours, total }: ProjectorBarProps) {
  const router = useRouter();
  const { prev, next, index } = neighbours;
  const [stepped, setStepped] = useState(false);
  const position = `${formatNumber(index + 1)} z ${formatNumber(total)}`;

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (isTyping(event.target) || document.querySelector("dialog[open]")) return;
    const target = event.key === "ArrowLeft" ? prev : event.key === "ArrowRight" ? next : null;
    if (target !== null) {
      event.preventDefault();
      setStepped(true);
      // Replace: Back leads out of the projection, not through every photo seen.
      router.replace(`/image/${target}`, { scroll: false });
    } else if (event.key === "Escape") {
      event.preventDefault();
      if (id !== null) returnToSlide(id, returnHref);
      router.replace(returnHref, { scroll: false });
    }
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener("keydown", listener);
    return () => {
      window.removeEventListener("keydown", listener);
      setStepped(false);
    };
  }, []);

  return (
    <div className={styles.bar}>
      <ButtonLink
        variant="plain"
        icon="lamp"
        href={returnHref}
        // Like the arrows: a photo that was closed is not a step in the history.
        replace
        scroll={false}
        onNavigate={() => {
          if (id !== null) returnToSlide(id, returnHref);
        }}
        title={`Zapal światło i wróć${place ? `: ${place}` : ""} (Esc)`}
        className={styles.lamp}
      >
        Zapal światło
      </ButtonLink>
      {place !== null && (
        <nav className={styles.steps} aria-label="Sąsiednie zdjęcia">
          <StepLink to={prev} label="Poprzednie" icon="prev" onStep={() => setStepped(true)} />
          <p className={styles.position}>
            <span className={styles.count} data-widest={`${formatNumber(total)} z ${formatNumber(total)}`}>
              {position}
            </span>
            <span className={styles.place}>{place}</span>
          </p>
          <StepLink to={next} label="Następne" icon="next" onStep={() => setStepped(true)} />
          <span role="status" className="sr-only">
            {stepped ? `Zdjęcie ${position}` : ""}
          </span>
        </nav>
      )}
    </div>
  );
}

/** Stays in place and keeps the focus at either end of the sequence, where it leads nowhere. */
function StepLink(props: { to: number | null; label: string; icon: "prev" | "next"; onStep: () => void }) {
  const { to, label, icon, onStep } = props;
  return (
    <Link
      href={to === null ? "#" : `/image/${to}`}
      replace
      scroll={false}
      prefetch={to !== null}
      aria-disabled={to === null || undefined}
      aria-keyshortcuts={icon === "prev" ? "ArrowLeft" : "ArrowRight"}
      onClick={(event) => {
        if (to === null) event.preventDefault();
        else onStep();
      }}
      className={`btn btn-quiet ${styles.step}`}
    >
      <Icon name={icon} size={22} className={styles.stepIcon} />
      <span className={styles.stepLabel}>{label}</span>
    </Link>
  );
}
