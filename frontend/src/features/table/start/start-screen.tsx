"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import { SearchField } from "../search-field.tsx";
import { leaveSearchField } from "../search-flight.ts";
import { SlideBox } from "./slide-box.tsx";
import styles from "./start.module.css";

const StartPhotos = dynamic(() => import("./start-photos.tsx"), { ssr: false });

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
  return (
    <div className={styles.start}>
      <StartIntro onSearch={onSearch} />
      <StartPhotos returning={returning} />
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
