"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { getImage, isNotFound, mediaUrl, queryKeys, type Image } from "@/lib/api";
import { findCachedImage } from "@/lib/image-cache";
import { loadImage } from "@/lib/image-loader";
import { getImageOverrides, useImageOverrides } from "@/lib/image-overrides";
import { cameFromApp, useOpenedImage } from "@/lib/navigation";
import { useLastSearchHref, useSearchReach } from "@/lib/search-stream";
import { setSequence, useNeighbours, useSequence, type Neighbours, type Sequence } from "@/lib/sequence";
import { useDocumentTitle } from "@/lib/use-document-title";
import { PhotoPanel, PhotoTitle } from "./photo-panel";
import { ProjectedPhoto, UndevelopedPhoto } from "./projected-photo";
import { ProjectorBar } from "./projector-bar";
import { usePhotoFiles } from "./use-photo-files";
import styles from "./projection.module.css";

/** Stays mounted from photo to photo (see app/image/layout.tsx); everything about one photo is keyed by its id. */
export function ProjectionView() {
  const param = useParams<{ id?: string }>().id;
  // A hidden route sees the parameters of the visible one. Hold the last photo
  // instead of rendering "no such photo" behind the scenes.
  const [held, setHeld] = useState(param);
  if (param !== undefined && param !== held) setHeld(param);
  const id = /^[1-9]\d{0,14}$/.test(held ?? "") ? Number(held) : null;

  const sequence = useSequence();
  const neighbours = useNeighbours(id ?? 0);
  const lastSearch = useLastSearchHref();
  const inSequence = sequence !== null && neighbours.index >= 0;
  const returnHref = inSequence ? sequence.href : lastSearch;
  const total = useWholeSequence(sequence, neighbours);

  const roomRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    // The focused control is gone when a slide was just opened (its link is
    // hidden now) or the photo changed under it. Then Tab starts from here. On
    // a direct visit nothing was focused, and the skip link stays first.
    const active = document.activeElement;
    const lost =
      active === null || active === document.body
        ? cameFromApp(window.location.pathname)
        : !active.checkVisibility();
    if (lost) roomRef.current?.focus({ preventScroll: true });
  }, [id]);

  return (
    <div ref={roomRef} tabIndex={-1} className={styles.room}>
      {id === null ? (
        <EmptyState page title="Nie ma takiego zdjęcia" action={<WaysOut href={returnHref} />}>
          Ten adres nie prowadzi do żadnego zdjęcia.
        </EmptyState>
      ) : (
        <Slide key={id} id={id} prev={neighbours.prev} next={neighbours.next} returnHref={returnHref} />
      )}
      <ProjectorBar
        id={id}
        returnHref={returnHref}
        place={inSequence ? sequence.label : null}
        neighbours={neighbours}
        total={total}
      />
    </div>
  );
}

/** Shown until the route knows its photo. After a click on a slide that photo is already here, so it is projected at once. */
export function ProjectionViewFallback() {
  const opened = useOpenedImage();
  return (
    <div className={styles.room}>
      {opened ? <OpeningSlide image={opened} /> : <PendingSlide />}
      <div className={styles.bar} />
    </div>
  );
}

function OpeningSlide({ image }: { image: Image }) {
  const files = usePhotoFiles(image);
  return (
    <article className={styles.layout} data-shape={shapeOf(files.ratio)} aria-busy="true">
      <ProjectedPhoto image={image} files={files} />
      <div className={styles.panel}>
        <div className={styles.head}>
          <PhotoTitle image={image} />
        </div>
      </div>
    </article>
  );
}

/** Panoramas take the full width, tall photos get some air. */
const shapeOf = (ratio: number) => (ratio >= 2.1 ? "wide" : ratio < 0.75 ? "tall" : undefined);

/** Photos loaded ahead of the one on the screen. */
const REACH = 4;

/**
 * Search results arrive in pages; "Następne" should not stop at the last one
 * that happened to be loaded on the table. Returns the length of the whole
 * sequence.
 */
function useWholeSequence(sequence: Sequence | null, neighbours: Neighbours): number {
  const search = neighbours.index >= 0 ? (sequence?.search ?? null) : null;
  const results = useSearchReach(search?.query ?? null, neighbours.index + 1 + REACH);

  useEffect(() => {
    if (!results || !sequence?.search) return;
    const known = new Set(sequence.ids);
    const { deleted } = getImageOverrides();
    const more = results.items.flatMap(({ image }) => (known.has(image.id) || deleted.has(image.id) ? [] : [image.id]));
    if (more.length > 0) setSequence({ ...sequence, ids: [...sequence.ids, ...more] });
  }, [results, sequence]);

  if (!search || !sequence || (results?.status === "done" && !results.hasMore)) return neighbours.total;
  const gone = sequence.ids.length - neighbours.total;
  return Math.max(search.total - gone, neighbours.total);
}

interface SlideProps {
  id: number;
  prev: number | null;
  next: number | null;
  returnHref: string;
}

/** One slide in the projector: its data, or what went wrong with it. */
function Slide({ id, prev, next, returnHref }: SlideProps) {
  const queryClient = useQueryClient();
  const deleted = useImageOverrides().deleted.has(id);
  // The photo being deleted stays on the screen until the list takes over.
  const [leaving, setLeaving] = useState<Image | null>(null);
  useLayoutEffect(() => () => setLeaving(null), []);

  const query = useQuery<Image>({
    queryKey: queryKeys.image(id),
    queryFn: ({ signal }) => getImage(id, signal),
    enabled: !deleted,
    placeholderData: () => findCachedImage(queryClient, id),
  });
  const missing = isNotFound(query.error);
  // Backend gone, but the photo came with the search results: show that copy.
  const copy = query.isError && !missing ? findCachedImage(queryClient, id) : undefined;
  const image = leaving ?? (deleted ? undefined : (query.data ?? copy));

  if (image) {
    return (
      <Projection
        image={image}
        outdated={query.isPlaceholderData || copy !== undefined || leaving !== null}
        error={copy ? query.error : null}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
        prev={prev}
        next={next}
        returnHref={returnHref}
        onDeleted={setLeaving}
      />
    );
  }
  if (deleted || missing) {
    return (
      <EmptyState
        page
        title={deleted ? "To zdjęcie zostało usunięte" : "Nie ma takiego zdjęcia"}
        action={<WaysOut href={returnHref} />}
      >
        {deleted ? "Nie ma go już w bazie ani w kolekcjach." : "Mogło zostać usunięte z bazy."}
      </EmptyState>
    );
  }
  if (query.isError) {
    return (
      <ErrorState
        page
        title="Nie udało się wczytać zdjęcia"
        error={query.error}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    );
  }
  return <PendingSlide />;
}

function WaysOut({ href }: { href: string }) {
  return (
    <>
      <ButtonLink variant="primary" href={href} scroll={false}>
        {href.startsWith("/?") ? "Wróć do wyników" : href === "/" ? "Szukaj zdjęć" : "Wróć"}
      </ButtonLink>
      {!href.startsWith("/library") && <ButtonLink href="/library">Otwórz bibliotekę</ButtonLink>}
    </>
  );
}

function PendingSlide() {
  return (
    <article className={styles.layout} aria-busy="true">
      <UndevelopedPhoto />
      <p role="status" className={styles.waiting}>
        Wczytywanie zdjęcia…
      </p>
    </article>
  );
}

interface ProjectionProps {
  image: Image;
  /** A copy from the cache, or one on its way out: no editing. */
  outdated: boolean;
  /** Why the copy could not be refreshed. */
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
  prev: number | null;
  next: number | null;
  returnHref: string;
  onDeleted: (image: Image) => void;
}

function Projection({ image, prev, next, ...panel }: ProjectionProps) {
  const titleId = useId();
  const files = usePhotoFiles(image);
  usePreloadedNeighbours(next, prev, files.settled);

  useDocumentTitle(`${image.title} | ScienceNet`);

  return (
    <article
      className={styles.layout}
      data-shape={shapeOf(files.ratio)}
      aria-labelledby={titleId}
    >
      <ProjectedPhoto image={image} files={files} />
      <PhotoPanel image={image} titleId={titleId} size={files.size} beside={next ?? prev} {...panel} />
    </article>
  );
}

/** Once the photo on the screen is sharp, fetch the slides on either side of it. */
function usePreloadedNeighbours(next: number | null, prev: number | null, ready: boolean) {
  const queryClient = useQueryClient();
  // Keeps the decoded bitmaps, so the next photo paints in its first frame.
  const held = useRef<HTMLImageElement[]>([]);

  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    const { signal } = controller;
    const preload = async (id: number) => {
      const image = await queryClient.ensureQueryData<Image>({
        queryKey: queryKeys.image(id),
        queryFn: (context) => getImage(id, context.signal),
      });
      for (const src of [mediaUrl(image.thumb_src), mediaUrl(image.full_src)]) {
        if (!src || signal.aborted) continue;
        held.current.push((await loadImage(src, { signal })).element);
      }
    };
    const run = async () => {
      for (const id of [next, prev]) {
        // Only a head start: the slide reports its own errors when it is opened.
        if (id !== null && !signal.aborted) await preload(id).catch(() => undefined);
      }
    };
    void run();
    return () => {
      controller.abort();
      held.current = [];
    };
  }, [next, prev, ready, queryClient]);
}
