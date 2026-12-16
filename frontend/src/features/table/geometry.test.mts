import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  PITCH,
  SLIDE,
  canPan,
  clampCamera,
  fitScale,
  mixCameras,
  placeCamera,
  renderWindow,
  revealCamera,
  toScreen,
  toWorld,
  zoomAround,
} from "./geometry.ts";
import type { Camera } from "./geometry.ts";

const viewport = { width: 1000, height: 800 };
const insets = { top: 20, right: 30, bottom: 100, left: 30 };
const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} ≠ ${expected}`);

describe("camera maths", () => {
  it("converts between the screen and the table and back", () => {
    const camera: Camera = { x: 40, y: -300, k: 0.6 };
    const point = toWorld(camera, { x: 512, y: 77 });
    close(toScreen(camera, point).x, 512);
    close(toScreen(camera, point).y, 77);
  });

  it("keeps the point under the pointer fixed while zooming, also halfway through", () => {
    const from: Camera = { x: 40, y: -300, k: 0.6 };
    const pointer = { x: 700, y: 250 };
    const under = toWorld(from, pointer);
    const to = zoomAround(from, pointer, 1.7);
    for (const t of [0.25, 0.5, 1]) {
      const screen = toScreen(mixCameras(from, to, t), under);
      close(screen.x, pointer.x);
      close(screen.y, pointer.y);
    }
  });

  it("stops the glass at the edge of the slides", () => {
    const bounds = { x: 0, y: 0, width: 3000, height: 3000 };
    const start = clampCamera({ x: 900, y: 900, k: 1 }, bounds, viewport, insets);
    assert.deepEqual(start, { x: 30, y: 20, k: 1 });
    const end = clampCamera({ x: -9000, y: -9000, k: 1 }, bounds, viewport, insets);
    assert.deepEqual(end, { x: 1000 - 30 - 3000, y: 800 - 100 - 3000, k: 1 });
  });

  it("lets a small set of slides move, but only within the screen", () => {
    const bounds = { x: 0, y: 0, width: 200, height: 200 };
    assert.deepEqual(clampCamera({ x: 400, y: 300, k: 1 }, bounds, viewport, insets), { x: 400, y: 300, k: 1 });
    assert.deepEqual(clampCamera({ x: 5000, y: -50, k: 1 }, bounds, viewport, insets), { x: 770, y: 20, k: 1 });
    assert.deepEqual(canPan({ x: 0, y: 0, k: 1 }, bounds, viewport, insets), { x: false, y: false });
  });

  it("fits and centres", () => {
    const bounds = { x: 0, y: 0, width: 1880, height: 100 };
    close(fitScale(bounds, viewport, insets), 0.5);
    const camera = placeCamera(bounds, viewport, insets, 0.5);
    close(camera.x, 30);
    assert.ok(camera.y > 20);
  });

  it("pans only as far as needed to reveal a slide", () => {
    const camera: Camera = { x: 0, y: 0, k: 1 };
    const inside = { x: 300, y: 300, width: SLIDE, height: SLIDE };
    assert.deepEqual(revealCamera(camera, inside, viewport, insets, 16), camera);
    const below = { x: 300, y: 640, width: SLIDE, height: SLIDE };
    assert.deepEqual(revealCamera(camera, below, viewport, insets, 16), { x: 0, y: 700 - 16 - 840, k: 1 });
  });

  it("renders a window that changes only when the camera crosses a slide", () => {
    const still = renderWindow({ x: -10, y: -10, k: 1 }, viewport);
    assert.deepEqual(renderWindow({ x: -11, y: -14, k: 1 }, viewport), still);
    assert.notDeepEqual(renderWindow({ x: -10 - PITCH, y: -10, k: 1 }, viewport), still);
    assert.ok(still.x <= -PITCH + 10 && still.x + still.width >= 1010 + PITCH - PITCH);
  });
});
