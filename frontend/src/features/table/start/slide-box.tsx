import styles from "./start.module.css";

const COUNT = 19;
const WIDTH = 136;
const HEIGHT = 30;

/** Edges of slides standing in a box, seen from above: a little uneven, the same for a given seed. */
function edges(seed: number) {
  return Array.from({ length: COUNT }, (_, i) => {
    const noise = ((i + 3) * (seed + 5) * 7919) % 11;
    const step = (WIDTH - 12) / COUNT;
    return { x: 6 + i * step, top: 3 + (noise % 5) + (noise === 7 ? -2.5 : 0), width: step - 1.4 };
  });
}

/** A box of slides with a label: one ready-made search. */
export function SlideBox({ seed, label, query }: { seed: number; label: string; query: string }) {
  return (
    <span className={styles.box}>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" className={styles.edges} aria-hidden="true">
        {edges(seed).map(({ x, top, width }) => (
          <rect key={x} x={x} y={top} width={width} height={HEIGHT} rx={0.8} />
        ))}
      </svg>
      <span className={styles.front}>
        <span className={styles.boxLabel}>{label}</span>
        <span className={styles.boxQuery}>{query}</span>
      </span>
    </span>
  );
}
