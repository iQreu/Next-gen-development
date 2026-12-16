"use client";

import { useId, useLayoutEffect, useState, type Ref } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Segmented } from "@/components/ui/segmented";
import { SEARCH_SOURCE_NOTES, formatNumber } from "@/lib/format";
import type { SearchState } from "@/lib/search-stream";
import { ARRANGEMENTS, type Arrangement } from "./groups.ts";
import { overallSource, resultsLabel } from "./results-text.ts";
import { SearchField } from "./search-field.tsx";
import type { TableMode } from "./table-session.ts";
import styles from "./dock.module.css";

const MODES = [
  { value: "table", label: "Stół", icon: "table" },
  { value: "list", label: "Lista", icon: "list" },
] as const;

export interface DockProps {
  query: string;
  onSearch: (query: string) => void;
  dockRef: Ref<HTMLElement>;
  searchRef: Ref<HTMLFormElement>;
  state: SearchState;
  /** Slides on the table right now, without deleted ones. */
  count: number;
  onLoadMore: () => void;
  onRetry: () => void;
  /** More results come by themselves as the user gets near the end. */
  automatic: boolean;
  /** The search found nothing or failed: only another search makes sense. */
  bare: boolean;
  arrangement: Arrangement;
  onArrange: (arrangement: Arrangement) => void;
  mode: TableMode;
  onMode: (mode: TableMode) => void;
  onZoom: (direction: 1 | -1) => void;
  /** The whole table is in sight. */
  whole: boolean;
  onShowAll: () => void;
  marking: boolean;
  onMarking: (marking: boolean) => void;
  loupe: boolean;
  onLoupe: (loupe: boolean) => void;
}

/** Everything the table can do, at the lower edge of the glass. */
export function Dock(props: DockProps) {
  const { query, onSearch, dockRef, searchRef, bare, arrangement, onArrange, mode, onMode, whole } = props;
  const { marking, onMarking, loupe, onLoupe } = props;
  const [opened, setOpen] = useState(false);
  const open = opened && !bare;
  const toolsId = useId();
  // In the list these tools have nothing to act on. They stay in place, so the dock keeps its shape.
  const glass = mode === "table" && !bare;
  // Hidden routes keep their state; the options should be closed on return.
  useLayoutEffect(() => () => setOpen(false), []);

  return (
    <section
      ref={dockRef}
      className={styles.dock}
      aria-label="Pulpit stołu"
      data-open={open ? "" : undefined}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.stopPropagation();
          setOpen(false);
        }
      }}
    >
      <ResultsStatus {...props} />
      <div className={styles.controls}>
        <div className={styles.searchRow}>
          <SearchField query={query} onSearch={onSearch} size="dock" formRef={searchRef} className={styles.search} />
          <IconButton
            icon={open ? "close" : "options"}
            label={open ? "Zamknij opcje stołu" : "Opcje stołu"}
            variant="quiet"
            className={styles.optionsButton}
            aria-expanded={open}
            aria-controls={toolsId}
            disabled={bare}
            onClick={() => setOpen(!open)}
          />
        </div>
        <div id={toolsId} className={styles.tools} data-dock-part="">
          <div className={styles.tool} data-wide="">
            <span className={styles.toolName} aria-hidden="true">
              Układ
            </span>
            <Segmented
              label="Układ slajdów"
              options={ARRANGEMENTS}
              value={arrangement}
              disabled={bare}
              onChange={(value) => {
                onArrange(value);
                setOpen(false);
              }}
            />
          </div>
          <div className={styles.tool} data-glass-only="">
            <span className={styles.toolName} aria-hidden="true">
              Przybliżenie
            </span>
            <div className={styles.cluster}>
              <IconButton icon="zoom-out" label="Oddal" shortcut="-" disabled={!glass} onClick={() => props.onZoom(-1)} />
              <IconButton icon="zoom-in" label="Przybliż" shortcut="+" disabled={!glass} onClick={() => props.onZoom(1)} />
              <button
                type="button"
                className={`btn btn-plain ${styles.fit}`}
                title={whole ? "Wróć na początek stołu (0)" : "Pokaż wszystko (0)"}
                aria-pressed={whole && glass}
                disabled={!glass}
                onClick={() => {
                  props.onShowAll();
                  setOpen(false);
                }}
              >
                <FitIcon />
                <span>Pokaż wszystko</span>
              </button>
            </div>
          </div>
          <div className={styles.tool}>
            <span className={styles.toolName} aria-hidden="true">
              Narzędzia
            </span>
            <div className={styles.cluster}>
              <button
                type="button"
                className={`btn btn-plain ${styles.named}`}
                aria-pressed={marking && !bare}
                title="Ołówek: klikaj slajdy, żeby je zaznaczać (O)"
                disabled={bare}
                onClick={() => onMarking(!marking)}
              >
                <Icon name="edit" />
                <span>Ołówek</span>
              </button>
              <button
                type="button"
                className={`btn btn-plain ${styles.named} ${styles.loupe}`}
                aria-pressed={loupe && glass}
                title="Lupa (L)"
                disabled={!glass}
                onClick={() => onLoupe(!loupe)}
              >
                <Icon name="loupe" />
                <span>Lupa</span>
              </button>
            </div>
          </div>
          <div className={styles.tool} data-wide="" data-view="">
            <span className={styles.toolName} aria-hidden="true">
              Widok
            </span>
            <Segmented
              label="Widok wyników"
              options={MODES}
              value={mode}
              disabled={bare}
              onChange={(value) => {
                onMode(value);
                setOpen(false);
              }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function ResultsStatus({ query, state, count, mode, automatic, onLoadMore, onRetry }: DockProps) {
  const { status, total, hasMore, error, pages } = state;
  const source = overallSource(pages);
  const failed = status === "error" && count > 0;
  const first = total === null;

  return (
    <div className={styles.status} data-dock-part="">
      {/* Changes once per page, not per slide, so it can be announced. */}
      <p role="status" className={styles.summary}>
        {failed ? (
          <span className={styles.failure}>
            <Icon name="alert" size={16} />
            <span>
              Nie udało się wczytać kolejnych zdjęć. <span className={styles.reason}>{error?.message}</span>
            </span>
          </span>
        ) : first ? (
          status === "error" ? null : (
            `Szukam „${query}”…`
          )
        ) : total === 0 ? (
          "0 wyników"
        ) : (
          <>
            {/* The same fact twice: in two words or, where there is room, in a sentence. */}
            <strong className={styles.brief}>{resultsLabel(total, source)}</strong>
            <span className={styles.lengthy}>
              <strong>{resultsLabel(total, null)}</strong>
              {source && <span className={styles.origin}>{SEARCH_SOURCE_NOTES[source]}</span>}
            </span>
          </>
        )}
      </p>
      {count > 0 && (
        <p className={styles.progress}>
          {status === "streaming" ? (
            "Wczytywanie…"
          ) : (
            <>
              <span className={styles.count}>
                {mode === "table" ? "Na stole" : "Na liście"} {formatNumber(count)} z {formatNumber(total ?? count)}
              </span>
              {failed ? (
                <Button size="sm" className={styles.more} onClick={onRetry}>
                  Spróbuj ponownie
                </Button>
              ) : (
                hasMore &&
                !automatic && (
                  <Button size="sm" className={styles.more} onClick={onLoadMore}>
                    Wczytaj więcej
                  </Button>
                )
              )}
            </>
          )}
        </p>
      )}
    </div>
  );
}

function FitIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3.5 7V4.5a1 1 0 0 1 1-1H7M13 3.5h2.5a1 1 0 0 1 1 1V7M16.5 13v2.5a1 1 0 0 1-1 1H13M7 16.5H4.5a1 1 0 0 1-1-1V13" />
      <rect x="7.25" y="7.25" width="5.5" height="5.5" rx="1" />
    </svg>
  );
}
