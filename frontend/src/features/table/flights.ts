import { SLIDE, clamp, toScreen } from "./geometry.ts";
import type { Point, Size } from "./geometry.ts";
import { prefersReducedMotion } from "@/lib/motion";
import type { Sight } from "./layout.ts";

const DURATION = 620;
/** The farthest slides start this much later. */
const MAX_DELAY = 280;
export const FLIGHT_TOTAL = DURATION + MAX_DELAY;
const EASING = "cubic-bezier(0.2, 0.8, 0.2, 1)";

interface Flight {
  animation: Animation;
  delay: number;
  /** Where it is going: the last keyframe. */
  goal: string;
}
/** Slides in the air. Asking the browser (getAnimations) would make it compute styles once more. */
const flying = new WeakMap<Element, Flight>();

type Scene = Pick<Sight, "layout" | "camera">;

/**
 * Moves every slide in `world` from where it was on screen to where it lies
 * now. The camera may have changed in the same moment: positions are compared
 * in pixels, so the whole change reads as one movement of the slides. A slide
 * that comes from far outside the screen, or leaves it, travels only from or to
 * just past the edge.
 *
 * Call it in a layout effect, after React wrote the new positions and before
 * the new camera is painted.
 */
export function flySlides(world: HTMLElement, before: Scene, after: Scene, viewport: Size) {
  if (prefersReducedMotion()) {
    if (before.layout.arrangement !== after.layout.arrangement) {
      world.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
    }
    return;
  }

  const { camera } = after;
  const keyframe = (point: Point, scale: number) =>
    `translate(${(point.x - camera.x) / camera.k}px, ${(point.y - camera.y) / camera.k}px) scale(${scale})`;
  const sameCamera = before.camera.x === camera.x && before.camera.y === camera.y && before.camera.k === camera.k;

  const moves: { element: HTMLElement; from: string; goal: string; distance: number; wait?: number }[] = [];
  for (const element of world.querySelectorAll<HTMLElement>("[data-slide]")) {
    const id = Number(element.dataset.slide);
    const target = after.layout.positions.get(id);
    const source = before.layout.positions.get(id);
    if (!target || !source) continue;

    const size = SLIDE * camera.k;
    const to = nearScreen(toScreen(camera, target), size, viewport);
    const goal = keyframe(to, 1);
    const flight = flying.get(element);
    // Results still arrive one by one, and most of them do not change where this one is going.
    if (flight && sameCamera && flight.goal === goal) continue;

    let start = source;
    let scale = 1;
    let wait: number | undefined;
    if (flight) {
      // Caught in flight: continue from the place it has reached, without waiting again.
      wait = Math.max(0, flight.delay - Number(flight.animation.currentTime ?? 0));
      const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform);
      start = { x: matrix.e, y: matrix.f };
      scale = matrix.a;
    }
    const from = nearScreen(toScreen(before.camera, start), size, viewport);
    const fromScale = (before.camera.k * scale) / camera.k;
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    if (distance < 0.5 && Math.abs(fromScale - 1) < 0.002) continue;
    moves.push({ element, from: keyframe(from, fromScale), goal, distance, wait });
  }

  const farthest = Math.max(1, ...moves.map((move) => move.distance));
  for (const { element, from, goal, distance, wait } of moves) {
    flying.get(element)?.animation.cancel();
    const delay = wait ?? MAX_DELAY * (distance / farthest);
    const animation = element.animate([{ transform: from }, { transform: goal }], {
      duration: DURATION,
      delay,
      easing: EASING,
      fill: "backwards",
    });
    flying.set(element, { animation, delay, goal });
    const land = () => {
      if (flying.get(element)?.animation === animation) flying.delete(element);
    };
    animation.onfinish = land;
    animation.oncancel = land;
  }
}

function nearScreen(point: Point, size: number, viewport: Size): Point {
  const margin = size * 1.5;
  return {
    x: clamp(point.x, -size - margin, viewport.width + margin),
    y: clamp(point.y, -size - margin, viewport.height + margin),
  };
}
