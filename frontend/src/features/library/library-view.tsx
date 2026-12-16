"use client";

import { keepPreviousData, useInfiniteQuery, type InfiniteData } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { useEffect, useEffectEvent, useLayoutEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Desk, SelectionBar, type Notice } from "@/components/ui/desk";
import { TextField } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { Segmented } from "@/components/ui/segmented";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { listImages, queryKeys, type Collection, type Image, type ImageSource, type Page } from "@/lib/api";
import { IMAGE_FORMS, countLabel, plural } from "@/lib/format";
import { applyOverrides, useImageOverrides } from "@/lib/image-overrides";
import { deselectImages, useSelection } from "@/lib/selection";
import { setSequence } from "@/lib/sequence";
import { useNearViewport } from "@/lib/viewport";
import { DeleteImagesDialog } from "./delete-images-dialog";
import styles from "./library.module.css";
import { PendingSheet, SHEET_SIZE, SlideSheet } from "./slide-sheet";
import { MAX_QUERY, libraryHref, useLibraryFilters } from "./use-library-filters";

const AddImageSheet = dynamic(() => import("./add-image-sheet"), { ssr: false });
const AddToCollectionDialog = dynamic(() => import("@/features/collections/add-to-collection-dialog"), { ssr: false });

const SOURCES: readonly { value: ImageSource | ""; label: string }[] = [
  { value: "", label: "Wszystkie" },
  { value: "nasa_images", label: "NASA" },
  { value: "apod", label: "Zdjęcia dnia" },
  { value: "user", label: "Własne" },
];

const MATCH_FORMS = ["pasuje", "pasują", "pasuje"] as const;

type OpenDialog = "add" | "collect" | "delete" | null;

/** Pages as sheets: without images deleted in this session and without repeats (pages shift when something is added). */
function toSheets(data: InfiniteData<Page<Image>> | undefined, overrides: Parameters<typeof applyOverrides>[1]): Image[][] {
  const seen = new Set<number>();
  return (data?.pages ?? []).map((page) =>
    applyOverrides(page.items, overrides).filter((image) => !seen.has(image.id) && seen.add(image.id)),
  );
}

export function LibraryView() {
  const { filters, text, changeText, flushText, changeSource, clear } = useLibraryFilters();
  const overrides = useImageOverrides();
  const selection = useSelection();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  // Chunks of dialogs load on first use and stay, so closing can return the focus.
  const [used, setUsed] = useState<ReadonlySet<OpenDialog>>(() => new Set());
  const [notice, setNotice] = useState<Notice | null>(null);
  const [freshId, setFreshId] = useState<number | null>(null);
  const [filed, setFiled] = useState<{ ids: ReadonlySet<number>; into: Pick<Collection, "id" | "name"> } | null>(null);

  const params = { page_size: SHEET_SIZE, source: filters.source, q: filters.q };
  const list = useInfiniteQuery({
    queryKey: [...queryKeys.imageLists, "sheets", params],
    queryFn: ({ pageParam, signal }) => listImages({ ...params, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.has_more ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
  });

  // Hidden routes keep their state: what was said or opened here must not wait for the return.
  useLayoutEffect(
    () => () => {
      setDialog(null);
      setNotice(null);
      setFreshId(null);
      setFiled(null);
    },
    [],
  );

  function show(next: OpenDialog) {
    setNotice(null);
    setUsed((current) => new Set(current).add(next));
    setDialog(next);
  }

  // Marks have done their job once the images are in a collection. Not earlier:
  // the dialog is still open and the same images may go to another one.
  function closeCollect() {
    setDialog(null);
    if (!filed) return;
    deselectImages(filed.ids);
    setNotice({
      text: `Dodano ${countLabel(filed.ids.size, IMAGE_FORMS)} do kolekcji „${filed.into.name}”.`,
      action: (
        <ButtonLink href={`/collections/${filed.into.id}`} variant="plain" size="sm">
          Otwórz
        </ButtonLink>
      ),
    });
    setFiled(null);
  }

  const sheets = toSheets(list.data, overrides);
  const ids = sheets.flatMap((images) => images.map((image) => image.id));
  const total = list.data?.pages.at(-1)?.total;
  const marked = [...selection.values()];
  const visible = new Set(ids);
  const hidden = marked.filter((image) => !visible.has(image.id)).length;
  const filtered = filters.q !== "" || filters.source !== "";

  const openSlide = () => setSequence({ kind: "library", label: "Biblioteka", href: libraryHref(filters), ids });

  return (
    <div className="page">
      <header className={styles.tools}>
        <div className={styles.title}>
          <h1 className="type-wide text-3xl">Biblioteka</h1>
          <p role="status" className="type-narrow text-lg text-fg-soft tabular-nums">
            {total !== undefined && !list.isPlaceholderData && (
              <>
                {countLabel(total, IMAGE_FORMS)}
                {filtered && ` ${plural(total, MATCH_FORMS)} do filtrów`}
              </>
            )}
          </p>
        </div>
        <div className={styles.filters} role="search">
          <div className={styles.search}>
            <TextField
              label="Szukaj w tytułach i opisach"
              hideLabel
              type="search"
              placeholder="Szukaj w tytułach i opisach"
              autoComplete="off"
              enterKeyHint="search"
              maxLength={MAX_QUERY}
              value={text}
              onChange={(event) => changeText(event.target.value)}
              onBlur={flushText}
              onKeyDown={(event) => {
                if (event.key === "Enter") flushText();
              }}
            />
            <Icon name="search" size={18} />
          </div>
          <Segmented
            label="Źródło zdjęć"
            options={SOURCES}
            value={filters.source}
            onChange={changeSource}
            className={styles.sources}
          />
        </div>
        <Button variant="primary" icon="plus" onClick={() => show("add")}>
          Dodaj zdjęcie
        </Button>
      </header>

      {list.isPending ? (
        <div className={styles.sheets}>
          <PendingSheet />
        </div>
      ) : !list.data ? (
        <ErrorState
          className="mt-8"
          error={list.error}
          title="Nie udało się wczytać biblioteki"
          onRetry={() => void list.refetch()}
          retrying={list.isFetching}
        />
      ) : ids.length === 0 && !list.hasNextPage ? (
        filtered ? (
          <EmptyState
            className="mt-8"
            title="Nic nie pasuje do filtrów"
            action={<Button onClick={clear}>Wyczyść filtry</Button>}
          >
            Wpisz inne słowo albo wybierz inne źródło. Tytuły i opisy z NASA są po angielsku.
          </EmptyState>
        ) : (
          <EmptyState
            className="mt-8"
            title="Biblioteka jest jeszcze pusta"
            action={
              <>
                <ButtonLink href="/" icon="search">
                  Szukaj w archiwum NASA
                </ButtonLink>
                <Button icon="plus" onClick={() => show("add")}>
                  Dodaj zdjęcie
                </Button>
              </>
            }
          >
            Każde zdjęcie, które znajdziesz, zapisuje się tutaj samo.
          </EmptyState>
        )
      ) : (
        <div className={styles.sheets} data-stale={list.isPlaceholderData ? "" : undefined}>
          {sheets.map(
            (images, index) =>
              images.length > 0 && (
                <SlideSheet
                  key={index}
                  images={images}
                  first={index * SHEET_SIZE + 1}
                  onOpen={openSlide}
                  freshId={freshId}
                />
              ),
          )}
          {list.isFetchNextPageError ? (
            <ErrorState
              error={list.error}
              title="Nie udało się wczytać kolejnych zdjęć"
              onRetry={() => void list.fetchNextPage()}
              retrying={list.isFetchingNextPage}
            />
          ) : (
            list.hasNextPage && (
              <NextSheet
                count={Math.min(SHEET_SIZE, Math.max(1, (total ?? 0) - ids.length))}
                idle={!list.isFetching}
                onNear={() => void list.fetchNextPage()}
              />
            )
          )}
        </div>
      )}

      {/* Room for the desk, so it never covers the last row for good. */}
      {marked.length > 0 && <div className="h-28" />}

      <Desk notice={notice} onDismiss={() => setNotice(null)}>
        <SelectionBar count={marked.length} hidden={hidden}>
          <Button variant="danger" onClick={() => show("delete")}>
            Usuń
          </Button>
          <Button variant="primary" onClick={() => show("collect")}>
            Dodaj do kolekcji
          </Button>
        </SelectionBar>
      </Desk>

      <DeleteImagesDialog
        open={dialog === "delete"}
        images={marked}
        hidden={hidden}
        onClose={() => setDialog(null)}
        onDeleted={(count) => {
          setDialog(null);
          setNotice({ text: count === 1 ? "Usunięto zdjęcie." : `Usunięto ${countLabel(count, IMAGE_FORMS)}.` });
        }}
      />
      {used.has("collect") && (
        <AddToCollectionDialog
          images={marked}
          open={dialog === "collect"}
          onClose={closeCollect}
          onAdded={(into, added) =>
            setFiled((current) => ({
              into,
              ids: new Set([...(current?.into.id === into.id ? current.ids : []), ...added.map((image) => image.id)]),
            }))
          }
        />
      )}
      {used.has("add") && (
        <AddImageSheet
          open={dialog === "add"}
          onClose={() => setDialog(null)}
          onCreated={(image) => {
            setDialog(null);
            setFreshId(image.id);
            setNotice({
              text: `Dodano „${image.title}”.`,
              action: (
                <ButtonLink href={`/image/${image.id}`} variant="plain" size="sm">
                  Otwórz
                </ButtonLink>
              ),
            });
            window.scrollTo({ top: 0 });
          }}
        />
      )}
    </div>
  );
}

/** The sheet that is on its way. Coming near the screen, it asks for its slides. */
function NextSheet({ count, idle, onNear }: { count: number; idle: boolean; onNear: () => void }) {
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  const near = useNearViewport(frame, "600px");
  const ask = useEffectEvent(onNear);
  useEffect(() => {
    if (near && idle) ask();
  }, [near, idle]);
  return (
    <div ref={setFrame}>
      <PendingSheet count={count} />
    </div>
  );
}

export function LibraryViewFallback() {
  return (
    <div className="page" aria-busy="true">
      <h1 className="type-wide text-3xl">Biblioteka</h1>
      <div className={styles.sheets}>
        <PendingSheet />
      </div>
    </div>
  );
}
