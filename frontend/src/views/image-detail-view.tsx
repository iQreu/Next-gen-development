"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, lazy, useId, useLayoutEffect, useState, useTransition, type ReactNode } from "react";
import { ConfirmDialog } from "@/components/dialog";
import { FormSkeleton } from "@/components/form-fields";
import { LazyImage } from "@/components/lazy-image";
import { EmptyState, ErrorState, errorMessage } from "@/components/states";
import { deleteImage, getImage, mediaUrl, queryKeys, type Image } from "@/lib/api";
import { IMAGE_SOURCE_LABELS, formatDate, formatDateTime, isHttpUrl, plainText } from "@/lib/format";
import { findCachedImage } from "@/lib/image-cache";
import { markImageDeleted } from "@/lib/image-overrides";
import { canGoBack } from "@/lib/navigation";
import { useLastSearchHref } from "@/lib/search-stream";

// Loaded on demand: the edit form with next/dynamic, the dialog with React.lazy.
const ImageEditForm = dynamic(() => import("@/components/image-edit-form"), {
  loading: () => <FormSkeleton rows={6} />,
});
const AddToCollectionDialog = lazy(() => import("@/components/add-to-collection-dialog"));

export function ImageDetailView() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const validId = Number.isInteger(id) && id > 0;
  const queryClient = useQueryClient();

  const imageQuery = useQuery<Image>({
    queryKey: queryKeys.image(id),
    queryFn: ({ signal }) => getImage(id, signal),
    enabled: validId,
    placeholderData: () => (validId ? findCachedImage(queryClient, id) : undefined),
  });

  if (!validId) return <MissingImage />;
  if (imageQuery.isPending) return <ImageDetailSkeleton />;
  if (imageQuery.isError) {
    return (
      <ErrorState
        error={imageQuery.error}
        onRetry={() => void imageQuery.refetch()}
        notFound={{
          title: "Nie ma takiego zdjęcia",
          body: "Mogło zostać usunięte z bazy. Wróć do wyszukiwarki albo biblioteki.",
          action: <MissingActions />,
        }}
      />
    );
  }
  return <ImageDetail image={imageQuery.data} isPlaceholder={imageQuery.isPlaceholderData} />;
}

function MissingActions() {
  return (
    <div className="flex flex-wrap gap-3">
      <Link href="/" className="btn btn-primary">
        Wyszukiwarka
      </Link>
      <Link href="/library" className="btn btn-quiet">
        Biblioteka
      </Link>
    </div>
  );
}

function MissingImage() {
  return (
    <EmptyState title="Nie ma takiego zdjęcia" action={<MissingActions />}>
      Adres nie wskazuje na żadne zdjęcie.
    </EmptyState>
  );
}

/** `isPlaceholder`: `image` is a cached copy shown while the fresh one loads. */
function ImageDetail({ image, isPlaceholder }: { image: Image; isPlaceholder: boolean }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const statusId = useId();
  const lastSearchHref = useLastSearchHref();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [collectionsOpen, setCollectionsOpen] = useState(false);
  const [openingCollections, startOpening] = useTransition();
  const [status, setStatus] = useState<string | null>(null);

  // Transient UI should not survive leaving the page (Next.js keeps it mounted but hidden).
  useLayoutEffect(
    () => () => {
      setConfirmDelete(false);
      setCollectionsOpen(false);
      setStatus(null);
    },
    [],
  );

  const removal = useMutation({
    mutationFn: () => deleteImage(image.id),
    onSuccess: () => {
      markImageDeleted(image.id);
      // Drop the cached entity instead of keeping it as stale data under its id.
      queryClient.removeQueries({ queryKey: queryKeys.image(image.id), exact: true });
      void queryClient.invalidateQueries({ queryKey: queryKeys.imageLists });
      void queryClient.invalidateQueries({ queryKey: queryKeys.collections });
      void queryClient.invalidateQueries({ queryKey: queryKeys.apodAll });
      setConfirmDelete(false);
      if (canGoBack()) router.back();
      else router.replace("/library");
    },
  });

  const description = plainText(image.description);
  const date = formatDate(image.date_created);
  const originalUrl = image.image_url && isHttpUrl(image.image_url) ? image.image_url : null;

  return (
    <article aria-labelledby={`${statusId}-title`}>
      <button
        type="button"
        onClick={() => (canGoBack() ? router.back() : router.push(lastSearchHref))}
        className="inline-flex items-center gap-2 rounded text-small text-mist hover:text-paper"
      >
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
        Wróć
      </button>

      <figure className="mt-4">
        <LazyImage
          src={mediaUrl(image.full_src)}
          fallbackSrc={mediaUrl(image.thumb_src)}
          alt={image.title}
          fit="contain"
          priority
          retryable
          className="h-[min(64vh,46rem)] min-h-64 w-full rounded-[2px]"
          errorLabel="Nie udało się wczytać zdjęcia"
        />
        {(image.photographer || originalUrl) && (
          <figcaption className="mt-2 flex flex-wrap justify-between gap-x-6 gap-y-1 text-caption text-mist">
            <span>{image.photographer ? `Autor: ${image.photographer}` : null}</span>
            {originalUrl && (
              <a href={originalUrl} target="_blank" rel="noopener noreferrer" className="link text-caption">
                Oryginalny plik (nowa karta)
              </a>
            )}
          </figcaption>
        )}
      </figure>

      <div className="mt-10 grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {editing ? (
            <section aria-labelledby={`${statusId}-title`}>
              <h1 id={`${statusId}-title`} className="font-display text-h1 font-light">
                Edycja zdjęcia
              </h1>
              <div className="mt-6">
                <ImageEditForm
                  image={image}
                  onCancel={() => setEditing(false)}
                  onDone={({ saved }) => {
                    setEditing(false);
                    setStatus(saved ? "Zapisano zmiany." : "Nic nie zmieniono.");
                  }}
                />
              </div>
            </section>
          ) : (
            <>
              <p className="text-small text-mist">
                {IMAGE_SOURCE_LABELS[image.source]}
                {date ? <>, {date}</> : null}
              </p>
              <h1
                id={`${statusId}-title`}
                className="mt-2 text-balance font-display text-h1 font-light tracking-[-0.01em] sm:text-display"
              >
                {image.title}
              </h1>
              {image.is_modified && (
                <p className="mt-4 border-l-2 border-sodium pl-3 text-small text-paper">
                  Ten wpis był edytowany. Ponowne pobranie z NASA nie nadpisze Twoich zmian.
                </p>
              )}
              {description ? (
                <p className="mt-6 max-w-[68ch] whitespace-pre-line text-lead text-paper/90">{description}</p>
              ) : (
                <p className="mt-6 text-mist">To zdjęcie nie ma opisu.</p>
              )}
            </>
          )}
        </div>

        <aside className="lg:col-span-5" aria-label="Akcje i dane zdjęcia">
          <div className="flex flex-wrap gap-3">
            {!editing && (
              // Editing starts from fresh data only: a cached copy may predate earlier edits.
              <button
                type="button"
                className="btn btn-primary"
                disabled={isPlaceholder}
                title={isPlaceholder ? "Wczytywanie aktualnych danych…" : undefined}
                onClick={() => {
                  setStatus(null);
                  setEditing(true);
                }}
              >
                Edytuj
              </button>
            )}
            <button
              type="button"
              className="btn btn-quiet"
              disabled={openingCollections}
              onClick={() => startOpening(() => setCollectionsOpen(true))}
            >
              {openingCollections ? "Otwieranie…" : "Dodaj do kolekcji"}
            </button>
            <button type="button" className="btn btn-danger" onClick={() => setConfirmDelete(true)}>
              Usuń zdjęcie
            </button>
          </div>
          <p id={statusId} role="status" className="mt-3 min-h-6 text-small text-oxygen">
            {status}
          </p>

          <dl className="mt-4 divide-y divide-rule border-y border-rule text-small">
            <MetaRow label="Źródło">{IMAGE_SOURCE_LABELS[image.source]}</MetaRow>
            {image.nasa_id && <MetaRow label="Identyfikator NASA">{image.nasa_id}</MetaRow>}
            {image.center && <MetaRow label="Ośrodek">{image.center}</MetaRow>}
            {image.photographer && <MetaRow label="Autor">{image.photographer}</MetaRow>}
            {date && <MetaRow label="Data wykonania">{date}</MetaRow>}
            <MetaRow label="Rodzaj">{image.media_type === "video" ? "Wideo (kadr)" : "Zdjęcie"}</MetaRow>
            <MetaRow label="Ostatnia zmiana">{formatDateTime(image.updated_at) ?? "brak danych"}</MetaRow>
          </dl>

          {image.keywords.length > 0 && (
            <div className="mt-6">
              <h2 className="text-small font-bold text-mist">Słowa kluczowe</h2>
              <ul className="mt-2 flex flex-wrap gap-2">
                {image.keywords.map((keyword) => (
                  <li key={keyword}>
                    <Link
                      href={`/?q=${encodeURIComponent(keyword)}`}
                      className="inline-block rounded-full border border-rule px-3 py-1 text-caption text-paper hover:border-sodium hover:text-sodium"
                    >
                      {keyword}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      {collectionsOpen && (
        <Suspense fallback={null}>
          <AddToCollectionDialog
            open={collectionsOpen}
            imageId={image.id}
            imageTitle={image.title}
            onClose={() => setCollectionsOpen(false)}
          />
        </Suspense>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Usunąć zdjęcie?"
        message={
          <>
            „{image.title}” zniknie z bazy danych i ze wszystkich kolekcji. Tej operacji nie można cofnąć.
          </>
        }
        confirmLabel="Usuń zdjęcie"
        pendingLabel="Usuwanie…"
        pending={removal.isPending}
        error={removal.isError ? errorMessage(removal.error) : null}
        onConfirm={() => removal.mutate()}
        onCancel={() => {
          removal.reset();
          setConfirmDelete(false);
        }}
      />
    </article>
  );
}

function MetaRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-4 py-2.5">
      <dt className="text-mist">{label}</dt>
      <dd className="min-w-0 break-words text-paper">{children}</dd>
    </div>
  );
}

export function ImageDetailSkeleton() {
  return (
    <div role="status" aria-label="Wczytywanie zdjęcia">
      <div className="skeleton h-4 w-16 rounded-[1px]" />
      <div className="skeleton mt-4 h-[min(64vh,46rem)] min-h-64 w-full rounded-[2px]" />
      <div className="mt-10 grid gap-12 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="skeleton h-3 w-40 rounded-[1px]" />
          <div className="skeleton h-12 w-4/5 rounded-[2px]" />
          <div className="skeleton mt-6 h-3 w-full rounded-[1px]" />
          <div className="skeleton h-3 w-11/12 rounded-[1px]" />
        </div>
        <div className="skeleton h-40 rounded-[2px] lg:col-span-5" />
      </div>
    </div>
  );
}
