"use client";

import { useState, type CSSProperties } from "react";
import { cn } from "@/lib/cn";

interface Hand {
  /** Where the pencil touches down, degrees clockwise from the top. */
  start: number;
  /** How far it goes; less than 360 leaves the oval open. */
  sweep: number;
  /** Radius change from start to end, in view box units. */
  drift: number;
  rx: number;
  ry: number;
  tilt: number;
  wobble: number;
}

// Five ways the same hand circles a slide.
const HANDS: readonly Hand[] = [
  { start: 30, sweep: 371, drift: 5, rx: 53.5, ry: 52, tilt: -3, wobble: 0.8 },
  { start: -34, sweep: 345, drift: -2.5, rx: 52.5, ry: 53, tilt: 2, wobble: 1 },
  { start: 47, sweep: 378, drift: 5.5, rx: 54, ry: 51.5, tilt: -2, wobble: 0.7 },
  { start: 14, sweep: 350, drift: 3.5, rx: 52, ry: 53, tilt: 3.5, wobble: 1.1 },
  { start: -15, sweep: 374, drift: -4.5, rx: 54, ry: 52.5, tilt: -4, wobble: 0.9 },
];

const POINTS = 22;
/** Between a circle (2) and the square it goes around; hugs the mount without hiding the print. */
const SQUARENESS = 4;

/** A smooth open curve around the centre of a 118-unit view box (the mount is 100 units). */
function drawOval(hand: Hand, shift: number): string {
  const points: [number, number][] = [];
  for (let i = 0; i <= POINTS; i += 1) {
    const t = i / POINTS;
    const angle = ((hand.start + hand.sweep * t - 90) * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const superellipse = (Math.abs(cos) ** SQUARENESS + Math.abs(sin) ** SQUARENESS) ** (-1 / SQUARENESS);
    const radius = superellipse + (hand.drift * (t - 0.5)) / 50;
    const wobble = hand.wobble * Math.sin(angle * 3 + hand.start) + shift * Math.sin(t * Math.PI * 2.5 + 0.6);
    const x = cos * (hand.rx * radius + wobble);
    const y = sin * (hand.ry * radius + wobble);
    const tilt = (hand.tilt * Math.PI) / 180;
    points.push([59 + x * Math.cos(tilt) - y * Math.sin(tilt), 59 + x * Math.sin(tilt) + y * Math.cos(tilt)]);
  }
  // Catmull-Rom through the points, as cubic Béziers. Rounded, so that server
  // and browser produce the same string.
  const n = (value: number) => Math.round(value * 10) / 10;
  let path = `M${n(points[0][0])} ${n(points[0][1])}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const before = points[Math.max(0, i - 1)];
    const [from, to] = [points[i], points[i + 1]];
    const after = points[Math.min(points.length - 1, i + 2)];
    path += `C${n(from[0] + (to[0] - before[0]) / 6)} ${n(from[1] + (to[1] - before[1]) / 6)} ${n(to[0] - (after[0] - from[0]) / 6)} ${n(to[1] - (after[1] - from[1]) / 6)} ${n(to[0])} ${n(to[1])}`;
  }
  return path;
}

// Wax on glass: two translucent strokes that part and meet, so the line varies
// in width and weight, plus two broken hairlines for the crumbling edges.
const SHAPES = HANDS.map((hand) => ({
  body: [drawOval(hand, -0.4), drawOval(hand, 0.45)],
  edges: [drawOval(hand, -1.1), drawOval(hand, 1.2)],
}));
const CRUMBS = ["0.028 0.009 0.061 0.014 0.017 0.006 0.09 0.02", "0.05 0.017 0.02 0.008 0.083 0.011 0.034 0.023"];

export interface PencilMarkProps {
  /** Any stable number, e.g. the image or collection id; picks the shape. */
  seed: number;
  /** CSS colour; the current pencil by default, collectionPencil(id).color for a collection. */
  color?: string;
  /** Draw the stroke when the mark appears. Turn off for marks that were there before. */
  animate?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * Hand-drawn, slightly open oval around the nearest positioned square parent.
 * Purely visual: the state it stands for must also exist as text or a checkbox.
 */
export function PencilMark({ seed, color = "var(--pencil)", animate = true, className, style }: PencilMarkProps) {
  // Dropped after the first run: hidden routes replay CSS animations when shown again.
  const [drawing, setDrawing] = useState(animate);
  const { body, edges } = SHAPES[Math.abs(Math.trunc(seed)) % SHAPES.length];
  return (
    <svg
      viewBox="0 0 118 118"
      className={cn("pencil-mark", className)}
      style={{ stroke: color, ...style }}
      data-drawing={drawing ? "" : undefined}
      onAnimationEnd={() => setDrawing(false)}
      aria-hidden="true"
    >
      {body.map((path, i) => (
        <path key={i} className="pencil-body" d={path} pathLength={1} strokeWidth={1.45} />
      ))}
      {edges.map((path, i) => (
        <path key={i} className="pencil-edge" d={path} pathLength={1} strokeWidth={0.5} strokeDasharray={CRUMBS[i]} />
      ))}
    </svg>
  );
}

/** A scribble in a collection's colour, as if trying the pencil, next to its name in text size. */
export function PencilSwatch({ color, size = 20 }: { color: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke={color}
      strokeWidth={2.3}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
      aria-hidden="true"
    >
      <path d="M2.4 12.6C4.6 8.4 7.3 4.6 8.7 5.3c1.5.8-3.6 8.4-2.1 9.3 1.6.9 5.4-8.5 7.1-7.6 1.5.8-2.7 6.6-1.2 7.4 1.2.6 3.2-2 5.2-4.1" />
    </svg>
  );
}
