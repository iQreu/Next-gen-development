"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ViewTransition, memo, useState, type CSSProperties, type MouseEventHandler, type ReactNode } from "react";
import { mediaUrl, type Image } from "@/lib/api";
import { IMAGE_SOURCE_SHORT, formatYear } from "@/lib/format";
import { sampleImageColor } from "@/lib/image-color";
import { getKnownImage } from "@/lib/image-loader";
import { noteOpening } from "@/lib/navigation";
import { toggleSelected, useIsSelected } from "@/lib/selection";
import { Icon } from "./icon";
import { LazyImage, type ImageStatus } from "./lazy-image";
import { PencilMark } from "./pencil-mark";

/** How much is printed on the mount: nothing, one line or two of the title with the year, or also the centre and source. */
export type SlidePrint = "none" | "line" | "title" | "full";

/** The part of Image a slide needs, so a form can preview one that does not exist yet. */
export type SlideImage = Pick<Image, "id" | "title" | "date_created" | "center" | "source" | "thumb_src">;

/** Aspect ratio of the window before the picture is known. */
const DEFAULT_RATIO = 3 / 2;

/** Every slide lies a little differently, always the same for a given id: -1.5 to 1.5 degrees. */
export function slideTilt(id: number): number {
  return (((Math.abs(id) * 7919) % 31) - 15) / 10;
}

/**
 * Shared element of the "lights out" transition. Wrap the picture on both ends
 * (the slide does it itself, the projection wraps its image) and it travels
 * between them. At most one element per image id may be in the visible view.
 */
export function SlideMorph({ id, children }: { id: number | null; children: ReactNode }) {
  return (
    <ViewTransition name={id === null ? undefined : `slide-${id}`} share="slide-morph" default="none">
      {children}
    </ViewTransition>
  );
}

export interface SlideMountProps {
  image: SlideImage;
  /** Makes the whole mount a link to the projection, `/image/${id}`. Needs a real Image. */
  href?: string;
  /** Runs on click before navigation, e.g. to call setSequence(). */
  onOpen?: MouseEventHandler<HTMLAnchorElement>;
  print?: SlidePrint;
  /** Adds the checkbox and the pencil mark, both wired to lib/selection. Needs a real Image. */
  selectable?: boolean;
  /** Plays the landing animation once, after this many milliseconds. Leave out for slides that were already there. */
  landDelay?: number;
  /** Skips the viewport check; for lists that mount only visible slides. */
  eager?: boolean;
  /** Turn off if the same image may appear twice in one view. */
  morph?: boolean;
  /** Extra controls on the mount (e.g. "Wyjmij"), above the link. Position them absolutely. */
  children?: ReactNode;
}

/**
 * A slide: square cardboard mount, a window in the picture's own proportions
 * and print below it. Fills the width of its parent; everything scales with it.
 */
export const SlideMount = memo(function SlideMount({
  image,
  href,
  onOpen,
  print = "title",
  selectable = false,
  landDelay,
  eager = false,
  morph = true,
  children,
}: SlideMountProps) {
  const src = mediaUrl(image.thumb_src);
  const year = formatYear(image.date_created);
  const name = year ? `${image.title}, ${year}` : image.title;

  const [ratio, setRatio] = useState<{ src: string | null; value: number } | null>(null);
  const known = getKnownImage(src);
  const naturalRatio =
    ratio?.src === src ? ratio.value : known && known.height > 0 ? known.width / known.height : DEFAULT_RATIO;

  const [status, setStatus] = useState<ImageStatus>("pending");
  // Dropped after the first run: hidden routes replay CSS animations when shown again.
  const [landing, setLanding] = useState(landDelay !== undefined);

  return (
    <div
      className="slide"
      data-status={status}
      data-print={print}
      data-landing={landing ? "" : undefined}
      style={
        {
          "--ratio": naturalRatio.toFixed(4),
          "--tilt": `${slideTilt(image.id)}deg`,
          "--land-delay": landing ? `${landDelay ?? 0}ms` : undefined,
        } as CSSProperties
      }
    >
      <div
        className="slide-body"
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget) setLanding(false);
        }}
      >
        <div className="slide-card">
          <div className="slide-stage">
            <div className="slide-window">
              {/* Only the picture travels; the mount with its step and shade stays on the table. */}
              <SlideMorph id={morph ? image.id : null}>
                <LazyImage
                  src={src}
                  alt=""
                  eager={eager}
                  className="h-full w-full"
                  onStatusChange={setStatus}
                  onLoad={(loaded) => {
                    if (loaded.height > 0) setRatio({ src, value: loaded.width / loaded.height });
                    if (image.id > 0) sampleImageColor(image, loaded);
                  }}
                  renderError={(retry) => <EmptyWindow onRetry={src ? retry : undefined} />}
                />
              </SlideMorph>
            </div>
          </div>
          {/* The link already says all this; print is for the eyes. */}
          <div className="slide-print" aria-hidden={href ? true : undefined}>
            <div className="slide-print-head">
              <span className="slide-title">{image.title}</span>
              {year && <span className="slide-year">{year}</span>}
            </div>
            <div className="slide-meta">
              <span>{image.center ?? ""}</span>
              <span>{IMAGE_SOURCE_SHORT[image.source]}</span>
            </div>
          </div>
        </div>
        {href && <SlideLink image={image as Image} href={href} name={name} onOpen={onOpen} />}
        {!href && print === "none" && <span className="sr-only">{name}</span>}
        {selectable && <SelectionMark image={image as Image} />}
        {children}
      </div>
    </div>
  );
});

interface SlideLinkProps {
  image: Image;
  href: string;
  name: string;
  onOpen: SlideMountProps["onOpen"];
}

/** Covers the whole card. */
function SlideLink({ image, href, name, onOpen }: SlideLinkProps) {
  const router = useRouter();
  return (
    <Link
      href={href}
      onClick={onOpen}
      onNavigate={(event) => {
        if (!noteOpening(image)) return;
        event.preventDefault();
        router.replace(href);
      }}
      draggable={false}
      aria-label={name}
      className="slide-link"
    />
  );
}

/** Separate component: marking one slide re-renders nothing but its checkbox and pencil. */
function SelectionMark({ image }: { image: Image }) {
  const selected = useIsSelected(image.id);
  // A mark that was already there when the slide appeared is not drawn again.
  const [initially] = useState(selected);
  const [touched, setTouched] = useState(false);
  return (
    <>
      {selected && <PencilMark seed={image.id} animate={touched || !initially} />}
      <label className="slide-check">
        <input
          type="checkbox"
          checked={selected}
          onChange={() => {
            setTouched(true);
            toggleSelected(image);
          }}
          aria-label={`Zaznacz: ${image.title}`}
        />
        <span className="slide-check-box" aria-hidden="true">
          <Icon name="check" size={14} strokeWidth={2.4} />
        </span>
      </label>
    </>
  );
}

function EmptyWindow({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="slide-empty">
      <span>Brak zdjęcia</span>
      {onRetry && (
        <button type="button" onClick={onRetry}>
          Wczytaj ponownie
        </button>
      )}
    </div>
  );
}
