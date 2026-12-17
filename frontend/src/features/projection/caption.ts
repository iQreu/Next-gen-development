import type { Image } from "../../lib/api.ts";
import { centerName } from "../../lib/centers.ts";

/** "JPL" to "Jet Propulsion Laboratory (JPL)"; anything unknown stays as it is. */
export function centerLabel(center: string | null): string | null {
  const code = center?.trim();
  if (!code) return null;
  const name = centerName(code);
  return name ? `${name} (${code})` : code;
}

export type TitleSize = "xl" | "lg" | "md" | "sm";

/** NASA titles run from "Saturn" to 300 characters, and some are one long catalogue number. */
export function titleSize(title: string): TitleSize {
  const longestWord = Math.max(...title.split(/[\s-]+/).map((word) => word.length));
  if (title.length > 150) return "sm";
  if (title.length > 72 || longestWord > 18) return "md";
  if (title.length > 26 || longestWord > 12) return "lg";
  return "xl";
}

const LONG_TEXT = 900;
const EXCERPT = 560;

/** First part of a very long description, cut after a sentence or at least a word. Null when it fits as it is. */
export function excerpt(text: string): string | null {
  if (text.length <= LONG_TEXT) return null;
  const head = text.slice(0, EXCERPT);
  const sentence = Math.max(head.lastIndexOf(". "), head.lastIndexOf(".\n"));
  if (sentence > EXCERPT * 0.6) return head.slice(0, sentence + 1);
  return `${head.slice(0, head.lastIndexOf(" ")).replace(/[\s,;:(]+$/, "")}…`;
}

export interface DescriptionView {
  text: string;
  /** Undefined is the language of the page, Polish. */
  lang: string | undefined;
  /** There is a translation to switch to and from. */
  translated: boolean;
}

/** Which version of the description to show. Headlines come back from the translation unchanged. */
export function descriptionView({
  original,
  lang,
  translation,
  wantsOriginal,
}: {
  original: string;
  lang: string | undefined;
  translation: string | null;
  wantsOriginal: boolean;
}): DescriptionView {
  const translated = Boolean(translation) && translation !== original;
  return translated && !wantsOriginal
    ? { text: translation ?? "", lang: undefined, translated }
    : { text: original, lang, translated };
}

export interface TextPart {
  text: string;
  href?: string;
}

/** Address as shown in running text: no protocol, and only the site when the path would break over lines. */
function shortAddress(url: string): string {
  const address = url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
  return address.length > 36 ? siteName(url) : address;
}

/** Splits a description into plain text and the web addresses NASA likes to paste into it. */
export function linkify(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let end = 0;
  for (const match of text.matchAll(/(?:https?:\/\/|\bwww\.)[^\s<>"„”]+/gi)) {
    // Punctuation after an address belongs to the sentence.
    const shown = match[0].replace(/[.,;:!?)\]'’]+$/, "");
    const url = /^www/i.test(shown) ? `https://${shown}` : shown;
    if (!URL.canParse(url)) continue;
    if (match.index > end) parts.push({ text: text.slice(end, match.index) });
    parts.push({ text: shortAddress(url), href: url });
    end = match.index + shown.length;
  }
  if (end < text.length) parts.push({ text: text.slice(end) });
  return parts;
}

/** The page about this photo at NASA: where its number leads. */
export function nasaPage(image: Pick<Image, "source" | "nasa_id">): string | null {
  if (!image.nasa_id) return null;
  if (image.source === "nasa_images") {
    return `https://images.nasa.gov/details/${encodeURIComponent(image.nasa_id)}`;
  }
  const apod = /^apod-\d\d(\d\d)-(\d\d)-(\d\d)$/.exec(image.nasa_id);
  return apod ? `https://apod.nasa.gov/apod/ap${apod[1]}${apod[2]}${apod[3]}.html` : null;
}

/** "www.youtube.com" to "YouTube"; other hosts by name. */
export function siteName(url: string): string {
  const host = new URL(url).hostname.replace(/^www\./, "");
  if (/(^|\.)(youtube(-nocookie)?\.com|youtu\.be)$/.test(host)) return "YouTube";
  if (/(^|\.)vimeo\.com$/.test(host)) return "Vimeo";
  return host;
}

/** Embed addresses open a bare player; the normal page is friendlier. */
export function filmPage(url: string): string {
  const youtube = /youtube(?:-nocookie)?\.com\/embed\/([\w-]+)/.exec(url);
  if (youtube) return `https://www.youtube.com/watch?v=${youtube[1]}`;
  const vimeo = /player\.vimeo\.com\/video\/(\d+)/.exec(url);
  if (vimeo) return `https://vimeo.com/${vimeo[1]}`;
  return url;
}
