"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { SlideMount } from "@/components/ui/slide-mount";
import type { StreamedImage } from "@/lib/search-stream";
import { SLIDE, toWorld, type Point } from "./geometry.ts";
import type { GlassCamera } from "./glass-camera.ts";
import { slidesIn, type TableLayout } from "./layout.ts";
import styles from "./loupe.module.css";

/** Diameter of the lens, pixels. */
const LENS = 260;
/** Scale in the lens at which a NASA thumbnail (640 px) is shown pixel for pixel. */
const FULL_DETAIL = 3.7;

/** Magnification that shows the thumbnail's own resolution, but never throws the slide around too fast. */
function lensScale(k: number): number {
  return Math.min(Math.max(FULL_DETAIL, k * 1.6), k * 5);
}

export interface LoupeProps {
  camera: GlassCamera;
  layout: TableLayout;
  items: ReadonlyMap<number, StreamedImage>;
  stage: RefObject<HTMLDivElement | null>;
}

/**
 * A glass that lies on the table: a second, closer camera over the same slides,
 * centred on the pointer. Only the slides under the lens are rendered in it.
 */
export default function Loupe({ camera, layout, items, stage }: LoupeProps) {
  const lensRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<Point | null>(null);
  const [under, setUnder] = useState<readonly number[]>([]);

  const draw = useEffectEvent(() => {
    const lens = lensRef.current;
    const world = worldRef.current;
    const pointer = pointerRef.current;
    if (!lens || !world) return;
    lens.style.visibility = pointer ? "visible" : "hidden";
    if (!pointer) return;
    const { current } = camera;
    const k = lensScale(current.k);
    const centre = toWorld(current, pointer);
    const radius = LENS / 2 / k;
    lens.style.transform = `translate(${pointer.x - LENS / 2}px, ${pointer.y - LENS / 2}px)`;
    world.style.transform = `translate(${LENS / 2 - centre.x * k}px, ${LENS / 2 - centre.y * k}px) scale(${k})`;
    const next = slidesIn(layout, {
      x: centre.x - radius,
      y: centre.y - radius,
      width: radius * 2,
      height: radius * 2,
    });
    setUnder((last) => (last.length === next.length && last.every((id, i) => id === next[i]) ? last : next));
  });

  useLayoutEffect(() => {
    draw();
    return camera.subscribe(() => draw());
  }, [camera, layout]);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const frame = element.getBoundingClientRect();
      pointerRef.current = { x: event.clientX - frame.left, y: event.clientY - frame.top };
      draw();
    };
    const onLeave = () => {
      pointerRef.current = null;
      draw();
    };
    element.addEventListener("pointermove", onMove);
    element.addEventListener("pointerleave", onLeave);
    return () => {
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerleave", onLeave);
      pointerRef.current = null;
    };
  }, [stage]);

  return (
    <div ref={lensRef} className={styles.lens} style={{ width: LENS, height: LENS }} aria-hidden="true">
      <div className={styles.view}>
        <div ref={worldRef} className={styles.world}>
          {under.map((id) => {
            const item = items.get(id);
            const point = layout.positions.get(id);
            if (!item || !point) return null;
            return (
              <div
                key={id}
                className={styles.place}
                style={{ width: SLIDE, transform: `translate(${point.x}px, ${point.y}px)` }}
              >
                <SlideMount image={item.image} print="full" morph={false} eager />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
