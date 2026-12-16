"use client";

import type { MouseEventHandler, ReactNode } from "react";
import { SlideMount } from "@/components/ui/slide-mount";
import { SlidePlaceholder } from "@/components/ui/states";
import type { Image } from "@/lib/api";
import { formatNumber } from "@/lib/format";
import styles from "./library.module.css";

/** One page of the library. 24 fills whole rows of 2, 3, 4, 6 and 8 pockets. */
export const SHEET_SIZE = 24;

function Sheet({ range, busy, children }: { range: string | null; busy?: boolean; children: ReactNode }) {
  return (
    <div className={styles.sheet} aria-busy={busy || undefined}>
      <div className={styles.margin} aria-hidden="true">
        {range && <span className={`type-narrow ${styles.range}`}>{range}</span>}
      </div>
      <div className={styles.pockets}>{children}</div>
    </div>
  );
}

export interface SlideSheetProps {
  images: readonly Image[];
  /** 1-based number of the first slide. */
  first: number;
  onOpen: MouseEventHandler<HTMLAnchorElement>;
  /** Has just been added: lands in its pocket. */
  freshId: number | null;
}

export function SlideSheet({ images, first, onOpen, freshId }: SlideSheetProps) {
  const last = first + images.length - 1;
  const range = last > first ? `${formatNumber(first)}–${formatNumber(last)}` : formatNumber(first);
  return (
    <Sheet range={range}>
      <ul aria-label={last > first ? `Zdjęcia od ${first} do ${last}` : `Zdjęcie ${first}`}>
        {images.map((image) => (
          <li key={image.id}>
            <SlideMount
              image={image}
              href={`/image/${image.id}`}
              onOpen={onOpen}
              selectable
              landDelay={image.id === freshId ? 120 : undefined}
            />
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

/** Undeveloped slides in place of a sheet that is on its way. */
export function PendingSheet({ count = SHEET_SIZE }: { count?: number }) {
  return (
    <Sheet range={null} busy>
      <ul aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <li key={i}>
            <SlidePlaceholder />
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
