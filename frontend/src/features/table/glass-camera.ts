import { prefersReducedMotion } from "@/lib/motion";
import { SLIDE, canPan, clamp, clampCamera, mixCameras, zoomAround } from "./geometry.ts";
import type { Camera, Insets, Point, Rect, Size } from "./geometry.ts";

/** Smallest and largest slide on screen, in pixels. */
const MIN_SLIDE = 40;
const MAX_SLIDE = 520;
/** Time constant of the short glide after a wheel notch or a zoom button, ms. */
const GLIDE = 60;
/** The gesture counts as finished this long after the last change. */
const SETTLE = 160;

export type CameraListener = (camera: Camera, settled: boolean) => void;

/**
 * Who decides where the camera is. "home" and "all" follow the layout: the
 * starting position, or the whole table in sight. Once the user has moved the
 * glass it is "free", and nothing else moves it.
 */
export type Pose = "home" | "all" | "free";

/**
 * The camera over the glass. Lives outside React: gestures change it many times
 * a second and listeners write straight to the DOM, once per animation frame.
 */
export class GlassCamera {
  current: Camera = { x: 0, y: 0, k: 1 };
  viewport: Size = { width: 1, height: 1 };
  insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  bounds: Rect = { x: 0, y: 0, width: 1, height: 1 };
  pose: Pose = "home";

  private readonly listeners = new Set<CameraListener>();
  private goal: Camera | null = null;
  private tween: { from: Camera; to: Camera; start: number; duration: number } | null = null;
  private frame = 0;
  private lastTick = 0;
  private settleTimer = 0;

  subscribe = (listener: CameraListener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** New size of the glass, or new slides on it. Follow with jump() or refresh(). */
  frameTable({ viewport, bounds, insets }: { viewport: Size; bounds: Rect; insets: Omit<Insets, "bottom"> }) {
    this.viewport = viewport;
    this.bounds = bounds;
    this.insets = { ...insets, bottom: this.insets.bottom };
  }

  /** Height covered by the dock, which the last row of slides can be pulled clear of. */
  setBottomInset(bottom: number) {
    this.insets = { ...this.insets, bottom };
  }

  /** Moves at once and tells listeners synchronously (for layout effects). */
  jump(camera: Camera, pose: Pose = this.pose) {
    this.cancelMotion();
    this.pose = pose;
    this.current = this.bounded(camera);
    window.clearTimeout(this.settleTimer);
    this.emit(true);
  }

  /** More slides on the table, nobody has asked for another view of it: a movement in progress goes on. */
  refresh() {
    this.current = this.bounded(this.current);
    if (this.goal) this.goal = this.bounded(this.goal);
    if (this.tween) this.tween.to = this.bounded(this.tween.to);
    this.emit(!this.moving);
  }

  /** Hands the camera over to the layout; the owner of the layout then moves it. */
  follow(pose: "home" | "all") {
    this.cancelMotion();
    this.pose = pose;
    this.emit(false);
  }

  /** Follows the hand: no smoothing, the point that was grabbed stays under the pointer. */
  panBy(dx: number, dy: number) {
    this.cancelMotion();
    this.pose = "free";
    this.current = this.bounded({ ...this.current, x: this.current.x + dx, y: this.current.y + dy });
    this.schedule();
  }

  zoomBy(factor: number, point: Point) {
    this.cancelMotion();
    this.pose = "free";
    this.current = this.zoomed(this.current, factor, point);
    this.schedule();
  }

  /** For input that comes in steps (wheel notches, buttons, keys): covers the step in a few frames. */
  glideBy(dx: number, dy: number) {
    const from = this.goal ?? this.current;
    this.glideTo(this.bounded({ ...from, x: from.x + dx, y: from.y + dy }));
  }

  glideZoom(factor: number, point: Point = this.middle()) {
    this.glideTo(this.zoomed(this.goal ?? this.current, factor, point));
  }

  /** Planned move: to the whole table, back to the start, to a focused slide. */
  travelTo(target: Camera, { duration = 420, pose = "free" }: { duration?: number; pose?: Pose } = {}) {
    this.goal = null;
    this.pose = pose;
    const to = this.bounded(target);
    if (prefersReducedMotion()) {
      this.tween = null;
      this.current = to;
    } else {
      this.tween = { from: this.current, to, start: performance.now(), duration };
    }
    this.schedule();
  }

  /** A hand on the glass stops whatever was moving. */
  stop() {
    if (this.tween) this.pose = "free";
    this.cancelMotion();
    this.schedule();
  }

  dispose() {
    this.cancelMotion();
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    window.clearTimeout(this.settleTimer);
  }

  /** Which way the glass can slide; a wheel over a timeline that fits in height scrolls through time. */
  get pannable() {
    return canPan(this.goal ?? this.current, this.bounds, this.viewport, this.insets);
  }

  /** The middle of the part of the glass that nothing covers. */
  middle(): Point {
    const { viewport, insets } = this;
    return {
      x: (insets.left + viewport.width - insets.right) / 2,
      y: (insets.top + viewport.height - insets.bottom) / 2,
    };
  }

  private bounded(camera: Camera): Camera {
    return clampCamera(camera, this.bounds, this.viewport, this.insets);
  }

  private zoomed(camera: Camera, factor: number, point: Point): Camera {
    // The view of the whole table may already be smaller than the hand can make it.
    const k = clamp(camera.k * factor, Math.min(MIN_SLIDE / SLIDE, camera.k), MAX_SLIDE / SLIDE);
    return this.bounded(zoomAround(camera, point, k));
  }

  private glideTo(goal: Camera) {
    this.tween = null;
    this.pose = "free";
    if (prefersReducedMotion()) this.current = goal;
    else this.goal = goal;
    this.schedule();
  }

  private get moving() {
    return this.tween !== null || this.goal !== null;
  }

  private cancelMotion() {
    this.goal = null;
    this.tween = null;
  }

  private schedule() {
    if (this.frame) return;
    this.lastTick = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.frame = 0;
    if (this.tween) {
      const { from, to, start, duration } = this.tween;
      const t = clamp((now - start) / duration, 0, 1);
      this.current = mixCameras(from, to, 1 - (1 - t) ** 3);
      if (t === 1) this.tween = null;
    } else if (this.goal) {
      const elapsed = Math.max(8, now - this.lastTick);
      const next = mixCameras(this.current, this.goal, 1 - Math.exp(-elapsed / GLIDE));
      const left = Math.abs(next.x - this.goal.x) + Math.abs(next.y - this.goal.y) + Math.abs(next.k - this.goal.k) * 400;
      this.current = left < 0.6 ? this.goal : next;
      if (left < 0.6) this.goal = null;
    }
    this.lastTick = now;
    const { moving } = this;
    this.emit(false);
    if (moving) this.frame = requestAnimationFrame(this.tick);
    window.clearTimeout(this.settleTimer);
    if (!moving) this.settleTimer = window.setTimeout(() => this.emit(true), SETTLE);
  };

  private emit(settled: boolean) {
    for (const listener of this.listeners) listener(this.current, settled);
  }
}
