"use client";

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { LazyImage } from "@/components/ui/lazy-image";
import { SlideMorph } from "@/components/ui/slide-mount";
import type { Image } from "@/lib/api";
import { PhotoZoom, type ZoomPoint } from "./photo-zoom";
import type { PhotoFiles } from "./use-photo-files";
import styles from "./projection.module.css";

/** Small files are enlarged at most this much; more would only show the pixels. */
const MAX_ENLARGEMENT = 2;
const MIN_WIDTH = 300;

/** The picture on the screen: as large as the room allows, in its own proportions, with nothing on it. */
export function ProjectedPhoto({ image, files }: { image: Image; files: PhotoFiles }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const { size, ratio } = files;
  const shownWidth = useWidth(frameRef);
  const [zoomAt, setZoomAt] = useState<ZoomPoint | null>(null);
  const canZoom = image.media_type === "image" && size !== null && shownWidth > 0 && size.width > shownWidth * 1.08;
  const limit = size ? Math.max(size.width * MAX_ENLARGEMENT, MIN_WIDTH) : null;

  const openZoom = (event: MouseEvent<HTMLButtonElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    // detail 0: pressed with the keyboard, so there is no point to aim at.
    setZoomAt(
      event.detail === 0
        ? { x: 0.5, y: 0.5 }
        : { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height },
    );
  };

  return (
    <div className={styles.stage}>
      <SlideMorph id={image.id}>
        <div
          ref={frameRef}
          className={styles.frame}
          data-limited={limit !== null && limit < 1400 ? "" : undefined}
          style={{ "--ratio": ratio.toFixed(4), "--limit": limit ? `${limit}px` : undefined } as CSSProperties}
        >
          <LazyImage
            src={files.full}
            fallbackSrc={files.thumb}
            preview={files.preview}
            alt={image.title}
            priority
            className="h-full w-full"
            onLoad={files.onLoad}
            onStatusChange={(status) => {
              if (status === "error") files.onError();
            }}
            renderError={(retry) => <MissingFile own={image.source === "user"} onRetry={files.full ? retry : undefined} />}
          />
          {canZoom && (
            <button type="button" className={styles.zoomTrigger} onClick={openZoom} aria-label="Powiększ do pełnego rozmiaru" />
          )}
        </div>
      </SlideMorph>
      {canZoom && size && files.full && (
        <PhotoZoom src={files.full} title={image.title} size={size} at={zoomAt} onClose={() => setZoomAt(null)} />
      )}
    </div>
  );
}

function MissingFile({ own, onRetry }: { own: boolean; onRetry?: () => void }) {
  return (
    <div className={styles.missing}>
      <p>
        {onRetry ? "Nie udało się wczytać pliku ze zdjęciem." : "Ten wpis nie ma pliku ze zdjęciem."}
        {own && onRetry && (
          <>
            <br />
            Jeśli to się powtarza, popraw jego adres w edycji.
          </>
        )}
      </p>
      {onRetry && (
        <Button icon="refresh" onClick={onRetry}>
          Wczytaj ponownie
        </Button>
      )}
    </div>
  );
}

/** The screen before anything is known about the photo. */
export function UndevelopedPhoto() {
  return (
    <div className={styles.stage} aria-hidden="true">
      <div className={styles.frame} style={{ "--ratio": 1.5 } as CSSProperties} />
    </div>
  );
}

function useWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}
