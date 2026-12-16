"use client";

import { useEffect, useLayoutEffect, useRef, type PointerEvent } from "react";
import { IconButton } from "@/components/ui/button";
import { getKnownImage } from "@/lib/image-loader";
import styles from "./projection.module.css";

/** Point of the photo to look at, 0 to 1 in both directions. */
export interface ZoomPoint {
  x: number;
  y: number;
}

interface PhotoZoomProps {
  src: string;
  title: string;
  size: { width: number; height: number };
  /** Null while closed. */
  at: ZoomPoint | null;
  onClose: () => void;
}

/**
 * The photo pixel for pixel over the whole window. Panning is plain scrolling,
 * so wheel, touch and arrow keys work by themselves; a mouse can also drag.
 */
export function PhotoZoom({ src, title, size, at, onClose }: PhotoZoomProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);
  const open = at !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    const pane = paneRef.current;
    if (!dialog || !at) {
      dialog?.close();
      return;
    }
    if (!dialog.open) dialog.showModal();
    if (!pane) return;
    pane.scrollTo(at.x * size.width - pane.clientWidth / 2, at.y * size.height - pane.clientHeight / 2);
    pane.focus();
  }, [at, size.width, size.height]);

  // The route was hidden with the photo enlarged.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    return () => dialog?.close();
  }, []);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    const pane = event.currentTarget;
    pane.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, left: pane.scrollLeft, top: pane.scrollTop, moved: false };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.hypot(dx, dy) > 4) start.moved = true;
    if (start.moved) event.currentTarget.scrollTo(start.left - dx, start.top - dy);
  };
  const file = getKnownImage(src);

  return (
    <dialog
      ref={dialogRef}
      className={styles.zoom}
      aria-label={`Pełny rozmiar: ${title}`}
      onClose={(event) => {
        if (open && !event.currentTarget.open) onClose();
      }}
    >
      {open && (
        <>
          <div
            ref={paneRef}
            className={styles.zoomPane}
            tabIndex={0}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={(event) => {
              const start = drag.current;
              drag.current = null;
              if (start && !start.moved && event.pointerType === "mouse") onClose();
            }}
            onPointerCancel={() => (drag.current = null)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- decoded by the load queue */}
            <img
              src={file?.src ?? src}
              crossOrigin={file?.crossOrigin}
              width={size.width}
              height={size.height}
              alt={title}
              draggable={false}
            />
          </div>
          <IconButton icon="close" label="Zamknij powiększenie" variant="quiet" onClick={onClose} className={styles.zoomClose} />
        </>
      )}
    </dialog>
  );
}
