import { clamp } from "./geometry.ts";
import type { Point } from "./geometry.ts";
import type { GlassCamera } from "./glass-camera.ts";

/** Movement in pixels after which a press is a drag, not a click. */
const DRAG_MOUSE = 4;
const DRAG_TOUCH = 9;
/** A wheel event this large, with whole numbers, comes from a notched wheel, not a trackpad. */
const NOTCH = 60;
const LINE = 18;

/** Safari reports a trackpad pinch with its own events. */
interface GestureEvent extends UIEvent {
  scale: number;
  clientX: number;
  clientY: number;
}

/**
 * Pointer, wheel and pinch on the glass. One finger or the mouse drags, two
 * fingers zoom, the wheel pans, ctrl + wheel (also a trackpad pinch) zooms
 * around the pointer. Returns the cleanup.
 */
export function attachGlassInput(
  stage: HTMLElement,
  camera: GlassCamera,
  { onGrab }: { onGrab: (grabbing: boolean) => void },
): () => void {
  const pointers = new Map<number, Point>();
  let origin: Point | null = null;
  let dragging = false;
  let swallowClick = false;

  const local = (event: { clientX: number; clientY: number }): Point => {
    const frame = stage.getBoundingClientRect();
    return { x: event.clientX - frame.left, y: event.clientY - frame.top };
  };
  const startDrag = () => {
    if (dragging) return;
    dragging = true;
    onGrab(true);
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0 && event.button !== 1) return;
    if (event.button === 1) event.preventDefault(); // no autoscroll
    swallowClick = false;
    pointers.set(event.pointerId, local(event));
    camera.stop();
    if (pointers.size === 1) origin = local(event);
    if (pointers.size === 2) {
      for (const id of pointers.keys()) stage.setPointerCapture(id);
      startDrag();
    }
  };

  const onPointerMove = (event: PointerEvent) => {
    const before = pointers.get(event.pointerId);
    if (!before) return;
    if (event.pointerType !== "touch" && event.buttons === 0) {
      // Let go where the page could not see it, e.g. over a menu of the browser.
      onPointerEnd(event);
      return;
    }
    const now = local(event);
    if (pointers.size === 1) {
      if (!dragging) {
        if (!origin) return;
        const limit = event.pointerType === "mouse" ? DRAG_MOUSE : DRAG_TOUCH;
        if (Math.hypot(now.x - origin.x, now.y - origin.y) < limit) return;
        stage.setPointerCapture(event.pointerId);
        startDrag();
      }
      camera.panBy(now.x - before.x, now.y - before.y);
      pointers.set(event.pointerId, now);
      return;
    }
    const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
    pointers.set(event.pointerId, now);
    if (!other || pointers.size > 2) return;
    const middle = { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 };
    const spread = Math.hypot(now.x - other.x, now.y - other.y);
    const spreadBefore = Math.hypot(before.x - other.x, before.y - other.y);
    camera.panBy((now.x - before.x) / 2, (now.y - before.y) / 2);
    if (spreadBefore > 8 && spread > 8) camera.zoomBy(spread / spreadBefore, middle);
  };

  const onPointerEnd = (event: PointerEvent) => {
    if (!pointers.delete(event.pointerId) || pointers.size > 0) return;
    origin = null;
    if (!dragging) return;
    dragging = false;
    onGrab(false);
    // The click that ends a drag comes right after this event.
    swallowClick = event.type === "pointerup";
    window.setTimeout(() => {
      swallowClick = false;
    }, 0);
  };

  const onClick = (event: MouseEvent) => {
    if (!swallowClick) return;
    swallowClick = false;
    event.preventDefault();
    event.stopPropagation();
  };

  const onWheel = (event: WheelEvent) => {
    event.preventDefault(); // the page must neither scroll nor zoom
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : event.deltaMode === WheelEvent.DOM_DELTA_LINE ? LINE : 400;
    let dx = event.deltaX * unit;
    let dy = event.deltaY * unit;
    const notched = Math.max(Math.abs(dx), Math.abs(dy)) >= NOTCH && Number.isInteger(dx) && Number.isInteger(dy);
    if (event.ctrlKey || event.metaKey) {
      const factor = Math.exp(-clamp(dy, -24, 24) * 0.01);
      if (notched) camera.glideZoom(factor, local(event));
      else camera.zoomBy(factor, local(event));
      return;
    }
    if (event.shiftKey && dx === 0) [dx, dy] = [dy, 0];
    const { x, y } = camera.pannable;
    if (!y && x && dx === 0) [dx, dy] = [dy, 0];
    if (notched) camera.glideBy(-dx, -dy);
    else camera.panBy(-dx, -dy);
  };

  let lastScale = 1;
  const onGesture = (raw: Event) => {
    const event = raw as GestureEvent;
    event.preventDefault();
    if (pointers.size > 0) return; // touch, already handled
    if (event.type === "gesturechange") camera.zoomBy(event.scale / lastScale, local(event));
    lastScale = event.type === "gestureend" ? 1 : event.scale;
  };

  const prevent = (event: Event) => event.preventDefault();

  stage.addEventListener("pointerdown", onPointerDown);
  stage.addEventListener("pointermove", onPointerMove);
  // On the window: a press that has not become a drag yet may end over the dock.
  window.addEventListener("pointerup", onPointerEnd);
  window.addEventListener("pointercancel", onPointerEnd);
  stage.addEventListener("click", onClick, { capture: true });
  stage.addEventListener("dragstart", prevent);
  stage.addEventListener("wheel", onWheel, { passive: false });
  for (const type of ["gesturestart", "gesturechange", "gestureend"]) {
    stage.addEventListener(type, onGesture, { passive: false });
  }
  return () => {
    if (dragging) onGrab(false);
    stage.removeEventListener("pointerdown", onPointerDown);
    stage.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerEnd);
    window.removeEventListener("pointercancel", onPointerEnd);
    stage.removeEventListener("click", onClick, { capture: true });
    stage.removeEventListener("dragstart", prevent);
    stage.removeEventListener("wheel", onWheel);
    for (const type of ["gesturestart", "gesturechange", "gestureend"]) stage.removeEventListener(type, onGesture);
  };
}
