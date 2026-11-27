import type { CSSProperties, ReactElement } from "react";
import { seededRandom } from "@/lib/profile-data";

const TILE = 48;
const COLS = 25;
const ROWS = 5;

/*
 * Three tones of the person's own hue (the same hue as their avatar tint),
 * each with a dark-mode counterpart, so the cover reads as "theirs" in both themes.
 */
const tones = [
  "fill-[oklch(0.84_0.06_var(--h))] dark:fill-[oklch(0.34_0.05_var(--h))]",
  "fill-[oklch(0.74_0.1_var(--h))] dark:fill-[oklch(0.44_0.08_var(--h))]",
  "fill-[oklch(0.58_0.12_var(--h))] dark:fill-[oklch(0.6_0.1_var(--h))]",
] as const;

/**
 * Generative cover band: a tile grid of quarter circles, half circles, discs and dots
 * seeded by the handle, denser on the right so the left side stays calm behind the
 * avatar. Deterministic, so server and client render the same SVG.
 */
export function CoverPattern({ seed, hue }: { seed: string; hue: number }) {
  const rand = seededRandom(`${seed}-cover`);
  const shapes: ReactElement[] = [];

  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const density = 0.12 + 0.7 * Math.pow(col / (COLS - 1), 1.3);
      const roll = rand();
      const kind = Math.floor(rand() * 5);
      const tone = tones[Math.floor(rand() * tones.length)]!;
      const rotation = Math.floor(rand() * 4) * 90;
      if (roll > density) continue;

      const x = col * TILE;
      const y = row * TILE;
      const cx = x + TILE / 2;
      const cy = y + TILE / 2;
      const key = `${row}-${col}`;
      const transform = `rotate(${rotation} ${cx} ${cy})`;

      switch (kind) {
        case 0:
          shapes.push(
            <path key={key} className={tone} transform={transform} d={`M${x} ${y}h${TILE}a${TILE} ${TILE} 0 0 1 ${-TILE} ${TILE}z`} />,
          );
          break;
        case 1:
          shapes.push(
            <path key={key} className={tone} transform={transform} d={`M${x} ${y}h${TILE}a${TILE / 2} ${TILE / 2} 0 0 1 ${-TILE} 0z`} />,
          );
          break;
        case 2:
          shapes.push(<circle key={key} className={tone} cx={cx} cy={cy} r={TILE / 2 - 5} />);
          break;
        case 3:
          shapes.push(<circle key={key} className={tone} cx={cx} cy={cy} r={5} />);
          break;
        default:
          shapes.push(
            <rect key={key} className={tone} transform={transform} x={x + 6} y={y + 6} width={TILE - 12} height={TILE / 2 - 6} rx={4} />,
          );
      }
    }
  }

  return (
    <div
      aria-hidden
      style={{ "--h": hue } as CSSProperties}
      className="h-32 overflow-hidden rounded-t-[calc(var(--radius-panel)_-_1px)] bg-[oklch(0.93_0.03_var(--h))] sm:h-44 dark:bg-[oklch(0.25_0.03_var(--h))]"
    >
      <svg
        viewBox={`0 0 ${TILE * COLS} ${TILE * ROWS}`}
        preserveAspectRatio="xMaxYMid slice"
        className="size-full"
        focusable="false"
      >
        {shapes}
      </svg>
    </div>
  );
}
