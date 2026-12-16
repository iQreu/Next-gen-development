"use client";

import { memo, useEffect, useState } from "react";
import { SlideMount, type SlidePrint } from "@/components/ui/slide-mount";
import type { Image } from "@/lib/api";
import styles from "./glass.module.css";

/** A slide that reached the browser longer ago than this is not shown as landing. */
const FRESH_MS = 1500;
/** Arrival time of slides that have already landed: virtualization mounts a slide many times. */
const landed = new Map<number, number>();

export interface TableSlideProps {
  image: Image;
  x: number;
  y: number;
  print: SlidePrint;
  delay: number;
  arrivedAt: number;
}

/** One slide at its place on the glass. Clicks and keys are handled by the glass itself. */
export const TableSlide = memo(function TableSlide({ image, x, y, print, delay, arrivedAt }: TableSlideProps) {
  const [landDelay] = useState(() =>
    landed.get(image.id) === arrivedAt || performance.now() - arrivedAt > FRESH_MS ? undefined : delay,
  );
  useEffect(() => {
    landed.set(image.id, arrivedAt);
  }, [image.id, arrivedAt]);

  return (
    <div className={styles.place} data-slide={image.id} style={{ transform: `translate(${x}px, ${y}px)` }}>
      <SlideMount image={image} href={`/image/${image.id}`} print={print} selectable eager landDelay={landDelay} />
    </div>
  );
});
