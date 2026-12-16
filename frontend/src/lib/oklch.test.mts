import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dominantColor, rgbToOklab } from "./oklch.ts";

type Rgb = [number, number, number];

/** RGBA buffer made of runs: [colour, number of pixels]. */
function pixels(...runs: [Rgb, number][]): Uint8ClampedArray {
  return Uint8ClampedArray.from(runs.flatMap(([rgb, count]) => Array.from({ length: count }, () => [...rgb, 255]).flat()));
}

const near = (actual: number, expected: number, tolerance: number) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);

describe("rgbToOklab", () => {
  it("maps white and red to their reference values", () => {
    const white = rgbToOklab(255, 255, 255);
    near(white[0], 1, 0.001);
    near(Math.hypot(white[1], white[2]), 0, 0.001);
    const red = rgbToOklab(255, 0, 0);
    near(red[0], 0.628, 0.001);
    near(Math.hypot(red[1], red[2]), 0.2577, 0.001);
  });
});

describe("dominantColor", () => {
  it("classifies a small subject on black space by the subject", () => {
    const color = dominantColor(pixels([[4, 4, 6], 950], [[40, 90, 220], 50]));
    assert.ok(color && !color.achromatic);
    near(color.hue, 264, 8);
  });

  it("ignores near-white paper around the subject", () => {
    const color = dominantColor(pixels([[252, 252, 250], 800], [[30, 150, 60], 200]));
    assert.ok(color && !color.achromatic);
    near(color.hue, 148, 10);
  });

  it("flags greyscale photos and keeps their lightness for sorting", () => {
    const dark = dominantColor(pixels([[70, 70, 70], 100]));
    const light = dominantColor(pixels([[200, 200, 200], 100]));
    assert.ok(dark?.achromatic && light?.achromatic);
    assert.ok(dark.lightness < light.lightness);
  });

  it("does not let a few coloured specks colour a grey photo", () => {
    assert.equal(dominantColor(pixels([[120, 120, 120], 950], [[255, 0, 0], 50]))?.achromatic, true);
  });

  it("does not split reds that straddle 0 degrees", () => {
    const color = dominantColor(pixels([[220, 40, 90], 50], [[220, 40, 70], 50], [[40, 90, 220], 60]));
    assert.ok(color);
    assert.ok(color.hue > 350 || color.hue < 30, `hue ${color.hue}`);
  });

  it("handles an all-black frame and transparent input", () => {
    assert.equal(dominantColor(pixels([[0, 0, 0], 10]))?.achromatic, true);
    assert.equal(dominantColor(new Uint8ClampedArray(40)), null);
  });
});
