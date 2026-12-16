"use client";

import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { Button } from "@/components/ui/button";
import { SlideMount } from "@/components/ui/slide-mount";
import { SlidePlaceholder } from "@/components/ui/states";
import type { Image } from "@/lib/api";
import { IMAGE_FORMS, countLabel } from "@/lib/format";
import { settleReturn } from "@/lib/navigation";
import { awaitedCount, type SearchState, type StreamedImage } from "@/lib/search-stream";
import { observeIntersection } from "@/lib/viewport";
import { groupImages, type Arrangement, type ColorLookup } from "./groups.ts";
import { handleSlideClick, handleSlideSpace } from "./slide-actions.ts";
import { tableSession } from "./table-session.ts";
import styles from "./table-list.module.css";

/** The next page is requested this far before the end of the list. */
const LOAD_AHEAD = "900px";
/** What the dock covers at the lower edge, pixels. */
const DOCK = 140;

export interface TableListProps {
  query: string;
  items: readonly StreamedImage[];
  arrangement: Arrangement;
  colors: ColorLookup;
  state: SearchState;
  marking: boolean;
  /** The slide the user comes back to from the projection. */
  returning: number | null;
  onOpen: (order: readonly number[]) => void;
  onLoadMore: () => void;
}

/** The same results as an ordinary scrolling page: nothing here needs dragging or zooming. */
export default function TableList({
  query,
  items,
  arrangement,
  colors,
  state,
  marking,
  returning,
  onOpen,
  onLoadMore,
}: TableListProps) {
  // Slides that were already on the table do not land again.
  const [openedAt] = useState(() => performance.now());
  const scrollerRef = useRef<HTMLDivElement>(null);
  const scrollKey = `${query}|${arrangement}`;
  // Back to where the list was left; another query or arrangement starts from the top.
  useLayoutEffect(() => {
    const { key, top } = tableSession.listScroll;
    if (scrollerRef.current) scrollerRef.current.scrollTop = key === scrollKey ? top : 0;
  }, [scrollKey]);
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (returning === null || !scroller) return;
    const slide = scroller.querySelector<HTMLElement>(`[data-slide="${returning}"]`);
    if (slide) {
      const box = slide.getBoundingClientRect();
      const frame = scroller.getBoundingClientRect();
      if (box.top < frame.top || box.bottom > frame.bottom - DOCK) slide.scrollIntoView({ block: "center" });
      slide.querySelector("a")?.focus({ preventScroll: true });
    }
    settleReturn();
  }, [returning]);

  const images = items.map((item) => item.image);
  const groups = groupImages(images, arrangement, colors);
  const byId = new Map(items.map((item) => [item.image.id, item]));
  const imageOf = (id: number): Image | undefined => byId.get(id)?.image;

  const waiting = awaitedCount(state);
  const automatic = arrangement === "relevance";

  return (
    <div
      ref={scrollerRef}
      className={styles.scroller}
      data-marking={marking ? "" : undefined}
      data-arrangement={arrangement}
      onScroll={(event) => {
        tableSession.listScroll = { key: scrollKey, top: event.currentTarget.scrollTop };
      }}
    >
      <div
        className={styles.sheet}
        onClickCapture={(event) => {
          if (handleSlideClick(event, marking, imageOf)) onOpen(groups.flatMap((group) => group.ids));
        }}
        onKeyDown={(event: KeyboardEvent) => void handleSlideSpace(event, imageOf)}
      >
        <div className={styles.groups}>
          {groups.map((group) => (
            <section
              key={group.key}
              aria-label={group.label || "Wyniki"}
              className={styles.group}
              style={group.label ? ({ "--count": group.ids.length } as CSSProperties) : undefined}
            >
              {group.label && (
                <h2 className={styles.heading}>
                  <span className="type-wide text-xl">{group.label}</span>
                  <span className="type-narrow text-sm text-fg-soft">
                    {group.note ? `${group.note}, ` : ""}
                    {countLabel(group.ids.length, IMAGE_FORMS)}
                  </span>
                </h2>
              )}
              <ul className={styles.grid}>
                {group.ids.map((id) => {
                  const item = byId.get(id) as StreamedImage;
                  return (
                    <li key={id} data-slide={id} className={styles.cell}>
                      <SlideMount
                        image={item.image}
                        href={`/image/${id}`}
                        print="title"
                        selectable
                        landDelay={item.arrivedAt > openedAt ? item.delay : undefined}
                      />
                    </li>
                  );
                })}
                {automatic && <Waiting count={waiting} />}
              </ul>
            </section>
          ))}
          {(groups.length === 0 || !automatic) && waiting > 0 && (
            <div className={styles.group} aria-hidden="true">
              <ul className={styles.grid}>
                <Waiting count={waiting} />
              </ul>
            </div>
          )}
        </div>

        {state.status === "done" && (
          <div className={styles.end}>
            {!state.hasMore ? (
              <p>To już wszystko: {countLabel(items.length, IMAGE_FORMS)}.</p>
            ) : automatic ? (
              <Sentinel key={items.length} onReach={onLoadMore} />
            ) : (
              <Button onClick={onLoadMore}>Wczytaj więcej</Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Waiting({ count }: { count: number }) {
  return Array.from({ length: count }, (_, index) => (
    <li key={`waiting-${index}`} className={`${styles.cell} ${styles.waiting}`} aria-hidden="true">
      <SlidePlaceholder />
    </li>
  ));
}

function Sentinel({ onReach }: { onReach: () => void }) {
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const reach = useEffectEvent(onReach);
  useEffect(() => {
    if (!element) return;
    return observeIntersection(element, LOAD_AHEAD, (entry) => {
      if (entry.isIntersecting) reach();
    });
  }, [element]);
  return <div ref={setElement} aria-hidden="true" />;
}
