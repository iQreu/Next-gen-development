import type { KeyboardEvent, MouseEvent } from "react";
import type { Image } from "@/lib/api";
import { toggleSelected } from "@/lib/selection";

/** Id of the slide an element belongs to. Slides are marked with data-slide on the table and in the list. */
export function slideIdOf(element: Element): number | null {
  const place = element.closest<HTMLElement>("[data-slide]");
  return place ? Number(place.dataset.slide) : null;
}

/**
 * Click on a slide, in the capture phase: decides before the link inside does.
 * With the pencil in hand it marks; returns true if the slide is being opened.
 */
export function handleSlideClick(
  event: MouseEvent,
  marking: boolean,
  imageOf: (id: number) => Image | undefined,
): boolean {
  const link = (event.target as Element).closest("a");
  const id = link && slideIdOf(link);
  if (id == null) return false;
  // Enter on a focused link (detail 0) and a new tab still open the slide.
  if (marking && event.detail > 0 && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    const image = imageOf(id);
    if (image) toggleSelected(image);
    return false;
  }
  return true;
}

/** Space on a focused slide marks it. Returns true when it did. */
export function handleSlideSpace(event: KeyboardEvent, imageOf: (id: number) => Image | undefined): boolean {
  const target = event.target as Element;
  if (event.key !== " " || !target.matches("a")) return false;
  const id = slideIdOf(target);
  if (id === null) return false;
  event.preventDefault();
  const image = imageOf(id);
  if (image) toggleSelected(image);
  return true;
}
