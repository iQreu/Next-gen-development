"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { SlideMount } from "@/components/ui/slide-mount";
import { EmptyMount } from "@/components/ui/states";
import { getApod, listImages, queryKeys, type Image, type Page } from "@/lib/api";
import { useImageOverrides } from "@/lib/image-overrides";
import { settleReturn } from "@/lib/navigation";
import { setSequence } from "@/lib/sequence";
import { SearchField } from "../search-field.tsx";
import { leaveSearchField } from "../search-flight.ts";
import { SlideBox } from "./slide-box.tsx";
import { pickStartSlides, samplePages } from "./start-slides.ts";
import styles from "./start.module.css";

const PAGE_SIZE = 48;
/** How long the middle of the table waits for the photo of the day before another slide takes it. */
const APOD_PATIENCE = 700;

interface Spot {
  /** Centre, as a share of the area. */
  x: number;
  y: number;
  /** Width in units of an ordinary slide. */
  size: number;
  tilt: number;
  /** Left out when the area is low or narrow. */
  optional?: boolean;
}

// Composed by hand for the area right of the text; some lie across its edge.
const FEATURE: Spot = { x: 0.47, y: 0.43, size: 1.95, tilt: 2.2 };
const SPOTS: readonly Spot[] = [
  { x: 0.82, y: 0.15, size: 1.04, tilt: -3.5 },
  { x: 0.11, y: 0.15, size: 1, tilt: -5 },
  { x: 0.78, y: 0.62, size: 1.12, tilt: -4 },
  { x: 0.14, y: 0.66, size: 1.06, tilt: 4 },
  { x: 0.49, y: 0.03, size: 0.96, tilt: 3 },
  { x: 0.42, y: 0.87, size: 1.08, tilt: -2.5 },
  { x: 1.03, y: 0.36, size: 1, tilt: 6 },
  { x: 0.98, y: 0.9, size: 1.04, tilt: 3 },
  { x: -0.23, y: 1.02, size: 1, tilt: -6, optional: true },
  { x: -0.62, y: 1.05, size: 1.04, tilt: 3.5, optional: true },
];

/** With nothing in the database yet, this many empty mounts wait on the glass. */
const EMPTY_MOUNTS = 6;

const BOXES = [
  { label: "Mgławice", query: "nebula" },
  { label: "Saturn", query: "saturn" },
  { label: "Apollo 11", query: "apollo 11" },
  { label: "Mars", query: "mars rover" },
] as const;

/** The table before the first search: the question, a few boxes to open and what is already in the database. */
export function StartScreen({
  onSearch,
  returning,
}: {
  onSearch: (query: string) => void;
  /** The slide the user comes back to from the projection. */
  returning: number | null;
}) {
  const scatterRef = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    if (returning === null) return;
    const slide = scatterRef.current?.querySelector<HTMLElement>(`a[href="/image/${returning}"]`);
    slide?.focus({ preventScroll: true });
    settleReturn();
  }, [returning]);

  const { deleted } = useImageOverrides();
  const library = useQuery<Page<Image> & { samples: Image[][] }>({
    // Under the image lists, so the projection finds these slides and edits refresh them.
    queryKey: [...queryKeys.imageLists, "start"],
    queryFn: async ({ signal }) => {
      const first = await listImages({ page: 1, page_size: PAGE_SIZE }, signal);
      const rest = await Promise.all(
        samplePages(first.total, PAGE_SIZE)
          .slice(1)
          .map((page) => listImages({ page, page_size: PAGE_SIZE }, signal)),
      );
      const samples = [first, ...rest].map((page) => page.items);
      return { ...first, items: samples.flat(), samples };
    },
    staleTime: 5 * 60_000,
  });
  // A bonus: it may take long or fail, and then nothing on the screen says so.
  const apod = useQuery({
    queryKey: queryKeys.apod(),
    queryFn: ({ signal }) => getApod(undefined, signal),
    retry: false,
    staleTime: 60 * 60_000,
  });
  const waited = useElapsed(APOD_PATIENCE);

  const photo = apod.data?.thumb_src && !deleted.has(apod.data.id) ? apod.data : null;
  const slides = pickStartSlides(library.data?.samples ?? [], SPOTS.length + 1);
  // The photo may come late. It takes the place of the first slide and the others stay where they are.
  const featured = photo ?? (apod.isPending && !waited ? null : slides[0]);
  const around = slides
    .slice(1)
    .map((image) => (deleted.has(image.id) || (photo && samePicture(image, photo)) ? null : image));
  const bare = !library.isPending && slides.length === 0;

  const open = (id: number) => {
    const ids = [featured, ...around].flatMap((image) => (image ? [image.id] : []));
    setSequence({ kind: "library", label: "zdjęcia na stole", href: "/", ids: ids.includes(id) ? ids : [id] });
  };
  const lay = (image: Image, spot: Spot, delay: number) => (
    <li key={image.id} className={styles.spot} data-optional={spot.optional ? "" : undefined} style={placed(spot)}>
      <SlideMount image={image} href={`/image/${image.id}`} print="title" landDelay={delay} onOpen={() => open(image.id)}>
        {image === photo && <p className={styles.tape}>Zdjęcie dnia NASA</p>}
      </SlideMount>
    </li>
  );

  return (
    <div className={styles.start}>
      <StartIntro onSearch={onSearch} />
      <ul ref={scatterRef} className={styles.scatter} aria-label="Zdjęcia z bazy" aria-hidden={bare && !photo ? true : undefined}>
        {SPOTS.map((spot, index) => {
          const image = around[index];
          if (image) return lay(image, spot, 90 + index * 55);
          return bare && index < EMPTY_MOUNTS ? <EmptySlide key={index} spot={spot} /> : null;
        })}
        {featured ? lay(featured, FEATURE, 260) : bare && <EmptySlide spot={FEATURE} />}
      </ul>
    </div>
  );
}

/** Text, field and boxes. Needs no data, so it is also what the server sends. */
export function StartIntro({ onSearch }: { onSearch?: (query: string) => void }) {
  const formRef = useRef<HTMLFormElement>(null);
  useLayoutEffect(() => {
    const form = formRef.current;
    return () => leaveSearchField(form);
  }, []);
  return (
    <div className={styles.intro}>
      <h1 className={styles.title}>Rozłóż archiwum NASA na stole</h1>
      <p className={styles.lead}>
        Zdjęcia lądują na podświetlanej szybie. Możesz je przesuwać i&nbsp;przybliżać, układać według roku, koloru
        albo ośrodka i&nbsp;zaznaczać ołówkiem najlepsze.
      </p>
      <SearchField query="" onSearch={onSearch} size="hero" describedBy="start-hint" formRef={formRef} className={styles.search} />
      <p id="start-hint" className={styles.hint}>
        NASA opisuje zdjęcia po angielsku, więc szukaj angielskich słów.
      </p>
      <ul className={styles.boxes} aria-label="Przykładowe wyszukiwania">
        {BOXES.map((box, index) => (
          <li key={box.query}>
            <Link href={`/?q=${encodeURIComponent(box.query)}`} scroll={false} className={styles.boxLink}>
              <SlideBox seed={index} label={box.label} query={box.query} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function samePicture(a: Image, b: Image): boolean {
  return a.id === b.id || a.title === b.title || a.thumb_url === b.thumb_url;
}

function EmptySlide({ spot }: { spot: Spot }) {
  return (
    <li className={styles.spot} style={placed(spot)} aria-hidden="true">
      <EmptyMount className="rotate-0" />
    </li>
  );
}

function placed({ x, y, size, tilt }: Spot): CSSProperties {
  return { "--x": x, "--y": y, "--size": size, "--lean": `${tilt}deg` } as CSSProperties;
}

/** True once `delay` ms have passed since the first render. */
function useElapsed(delay: number): boolean {
  const [elapsed, setElapsed] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setElapsed(true), delay);
    return () => window.clearTimeout(timer);
  }, [delay]);
  return elapsed;
}
