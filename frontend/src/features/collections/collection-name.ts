import type { CSSProperties } from "react";

export interface NameSetting {
  /** Goes to data-size: which step of the type scale the name gets. */
  size: "large" | "medium" | "small";
  style: CSSProperties;
}

/**
 * Sets a collection's name the way a typesetter would: a short one wide and
 * large, a longer one narrower to stay on one line, a very long one smaller.
 * Used with the .name class of collections.module.css.
 */
export function setName(name: string): NameSetting {
  const length = name.trim().length;
  const size = length <= 44 ? "large" : length <= 80 ? "medium" : "small";
  const [from, to] = { large: [14, 44], medium: [30, 80], small: [60, 120] }[size];
  const squeeze = Math.min(1, Math.max(0, (length - from) / (to - from)));
  const longestWord = Math.max(1, ...name.split(/[\s-]+/).map((word) => word.length));
  return {
    size,
    style: {
      "--name-width": `${Math.round(125 - squeeze * 47)}%`,
      // Widest setting at which the longest word still fits a phone or a tablet.
      "--name-width-phone": `${Math.round(Math.min(118, Math.max(62, 1650 / longestWord)))}%`,
    } as CSSProperties,
  };
}
