"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { mediaUrl, type Image } from "@/lib/api";
import { cn } from "@/lib/cn";
import { IMAGE_SOURCE_SHORT, formatYear } from "@/lib/format";
import { LazyImage } from "./lazy-image";

export function ImageGrid({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <ul
      aria-label={label}
      className={cn(
        "grid grid-cols-[repeat(auto-fill,minmax(min(13.5rem,100%),1fr))] gap-x-5 gap-y-9",
        className,
      )}
    >
      {children}
    </ul>
  );
}

export interface ImageTileProps {
  image: Image;
  /** Play the arrival animation (streamed results). */
  animateIn?: boolean;
  /** Arrival delay in ms, so a burst of results lands one after another. */
  delay?: number;
  showSource?: boolean;
  /** Extra controls rendered under the tile, outside the link. */
  actions?: ReactNode;
}

export function ImageTile({ image, animateIn = false, delay = 0, showSource = false, actions }: ImageTileProps) {
  // Drop the animation class once it has played, so a route restored from
  // Activity (display:none → visible) does not replay it.
  const [arrived, setArrived] = useState(!animateIn);
  const year = formatYear(image.date_created);
  const meta = [showSource ? IMAGE_SOURCE_SHORT[image.source] : null, image.center, year]
    .filter(Boolean)
    .join(", ");

  return (
    <li
      className={cn("flex flex-col", !arrived && "animate-arrive")}
      style={!arrived && delay > 0 ? { animationDelay: `${Math.round(delay)}ms` } : undefined}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setArrived(true);
      }}
    >
      <Link href={`/image/${image.id}`} className="group block rounded-[2px]">
        <div className="relative">
          <LazyImage
            src={mediaUrl(image.thumb_src)}
            fallbackSrc={mediaUrl(image.full_src)}
            // Decorative here: the title below is part of the same link.
            alt=""
            className="aspect-[4/3] rounded-[2px] ring-1 ring-rule transition-shadow group-hover:ring-2 group-hover:ring-sodium"
          />
          {image.media_type === "video" && (
            <span className="absolute left-2 top-2 rounded-full bg-night/85 px-2 py-0.5 text-caption text-paper">
              Wideo
            </span>
          )}
          {image.is_modified && (
            <span className="absolute right-2 top-2 rounded-full bg-night/85 px-2 py-0.5 text-caption text-sodium">
              Edytowane
            </span>
          )}
        </div>
        <p className="mt-2.5 line-clamp-2 text-small font-bold leading-snug text-paper group-hover:underline group-hover:decoration-sodium group-hover:underline-offset-2">
          {image.title}
        </p>
        {meta && <p className="mt-0.5 text-caption text-mist">{meta}</p>}
      </Link>
      {actions && <div className="mt-2">{actions}</div>}
    </li>
  );
}

export function TileSkeletons({ count = 8 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} aria-hidden="true">
          <div className="skeleton aspect-[4/3] rounded-[2px]" />
          <div className="skeleton mt-3 h-3 w-4/5 rounded-[1px]" />
          <div className="skeleton mt-2 h-3 w-2/5 rounded-[1px]" />
        </li>
      ))}
    </>
  );
}
