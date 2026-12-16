/** Colour maths for sorting slides by colour. Pure, no DOM. */

export interface ImageColor {
  /** OKLCH hue in degrees, 0-360. Meaningless when `achromatic`. */
  hue: number;
  /** OKLCH chroma of the dominant hue, 0 to about 0.37. */
  chroma: number;
  /** Mean OKLCH lightness of the subject, 0-1. */
  lightness: number;
  /** Black-and-white photos and ones without a clear colour. */
  achromatic: boolean;
}

/** sRGB channels 0-255 to OKLab. */
export function rgbToOklab(r: number, g: number, b: number): [l: number, a: number, b: number] {
  const lr = toLinear(r);
  const lg = toLinear(g);
  const lb = toLinear(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function toLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

const BINS = 36;
const BIN_DEGREES = 360 / BINS;
/** Below this a pixel counts as empty space around the subject. */
const DARK = 0.24;
/** Above this, with almost no chroma, it is paper or blown-out sky. */
const BRIGHT = 0.95;
/** Chroma from which a pixel counts as coloured. */
const COLOURED = 0.035;
/** Share of the subject that has to be coloured for the photo to have a colour. */
const MIN_COLOURED_SHARE = 0.12;

/**
 * Dominant colour of RGBA pixels. Near-black background and near-white are
 * ignored, so a photo of space is classified by its subject. Returns null only
 * for fully transparent input.
 */
export function dominantColor(pixels: ArrayLike<number>): ImageColor | null {
  const weight = new Float64Array(BINS);
  const sumA = new Float64Array(BINS);
  const sumB = new Float64Array(BINS);
  let opaque = 0;
  let allLightness = 0;
  let subject = 0;
  let subjectLightness = 0;
  let coloured = 0;

  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    const [l, a, b] = rgbToOklab(pixels[i], pixels[i + 1], pixels[i + 2]);
    const c = Math.hypot(a, b);
    opaque += 1;
    allLightness += l;
    if (l < DARK || (l > BRIGHT && c < COLOURED)) continue;
    subject += 1;
    subjectLightness += l;
    if (c < COLOURED) continue;
    coloured += 1;
    const bin = Math.floor(hueOf(a, b) / BIN_DEGREES) % BINS;
    weight[bin] += c;
    sumA[bin] += a * c;
    sumB[bin] += b * c;
  }

  if (opaque === 0) return null;
  if (subject === 0) {
    return { hue: 0, chroma: 0, lightness: allLightness / opaque, achromatic: true };
  }
  const lightness = subjectLightness / subject;
  if (coloured / subject < MIN_COLOURED_SHARE) return { hue: 0, chroma: 0, lightness, achromatic: true };

  // Strongest window of three neighbouring bins, so a hue that straddles two
  // bins (or 0 degrees) is not split in half.
  let peak = 0;
  let best = -1;
  const window = (bin: number, values: Float64Array) =>
    values[(bin + BINS - 1) % BINS] + values[bin] + values[(bin + 1) % BINS];
  for (let bin = 0; bin < BINS; bin += 1) {
    const total = window(bin, weight);
    if (total > best) {
      best = total;
      peak = bin;
    }
  }
  const a = window(peak, sumA) / best;
  const b = window(peak, sumB) / best;
  return { hue: hueOf(a, b), chroma: Math.hypot(a, b), lightness, achromatic: false };
}

function hueOf(a: number, b: number): number {
  const degrees = (Math.atan2(b, a) * 180) / Math.PI;
  return degrees < 0 ? degrees + 360 : degrees;
}
