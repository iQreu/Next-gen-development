"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { CollectionForm } from "@/components/collection-form";
import { ConfirmDialog } from "@/components/dialog";
import { ImageGrid, ImageTile, TileSkeletons } from "@/components/image-tile";
import { EmptyState, ErrorState, errorMessage } from "@/components/states";
import {
  deleteCollection,
  getCollection,
  queryKeys,
  removeCollectionItem,
  updateCollection,
  type CollectionDetail,
  type CollectionInput,
  type Image,
} from "@/lib/api";
import { IMAGE_FORMS, countLabel, formatDate } from "@/lib/format";

export function CollectionDetailView() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const validId = Number.isInteger(id) && id > 0;

  const detail = useQuery({
    queryKey: queryKeys.collection(id),
    queryFn: ({ signal }) => getCollection(id, signal),
    enabled: validId,
  });

  const notFound = {
    title: "Nie ma takiej kolekcji",
    body: "Mogła zostać usunięta.",
    action: (
      <Link href="/collections" className="btn btn-quiet">
        Wszystkie kolekcje
      </Link>
    ),
  };

  if (!validId) {
    return (
      <EmptyState title={notFound.title} action={notFound.action}>
        {notFound.body}
      </EmptyState>
    );
  }
  if (detail.isPending) return <CollectionDetailSkeleton />;
  if (detail.isError) {
    return <ErrorState error={detail.error} onRetry={() => void detail.refetch()} notFound={notFound} />;
  }
  return <CollectionDetailContent collection={detail.data} />;
}

function CollectionDetailContent({ collection }: { collection: CollectionDetail }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const detailKey = queryKeys.collection(collection.id);

  useLayoutEffect(
    () => () => {
      setConfirmDelete(false);
      setStatus(null);
    },
    [],
  );

  const update = useMutation({
    mutationFn: (input: CollectionInput) => updateCollection(collection.id, input),
    onSuccess: (updated) => {
      queryClient.setQueryData<CollectionDetail>(detailKey, (old) => (old ? { ...old, ...updated } : old));
      void queryClient.invalidateQueries({ queryKey: queryKeys.collectionList });
      setEditing(false);
      setStatus("Zapisano zmiany kolekcji.");
    },
  });

  const removal = useMutation({
    mutationFn: () => deleteCollection(collection.id),
    onSuccess: () => {
      // Drop the cached entity instead of keeping it as stale data under its id.
      queryClient.removeQueries({ queryKey: detailKey, exact: true });
      void queryClient.invalidateQueries({ queryKey: queryKeys.collectionList });
      setConfirmDelete(false);
      router.replace("/collections");
    },
  });

  const removeItem = useMutation({
    mutationFn: (image: Image) => removeCollectionItem(collection.id, image.id),
    onSuccess: (_, image) => {
      queryClient.setQueryData<CollectionDetail>(detailKey, (old) =>
        old
          ? {
              ...old,
              images: old.images.filter((item) => item.id !== image.id),
              image_count: Math.max(0, old.image_count - 1),
            }
          : old,
      );
      void queryClient.invalidateQueries({ queryKey: detailKey });
      void queryClient.invalidateQueries({ queryKey: queryKeys.collectionList });
      setStatus(`Usunięto „${image.title}” z kolekcji.`);
    },
  });

  const removingId = removeItem.isPending ? removeItem.variables?.id : null;
  const created = formatDate(collection.created_at);

  return (
    <>
      <Link href="/collections" className="inline-flex items-center gap-2 rounded text-small text-mist hover:text-paper">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
        Wszystkie kolekcje
      </Link>

      <header className="mt-4 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {editing ? (
            <>
              <h1 className="font-display text-h1 font-light">Edycja kolekcji</h1>
              <div className="mt-6 max-w-xl">
                <CollectionForm
                  initial={{ name: collection.name, description: collection.description }}
                  submitLabel="Zapisz zmiany"
                  pendingLabel="Zapisywanie…"
                  pending={update.isPending}
                  error={update.isError ? errorMessage(update.error) : null}
                  onSubmit={(input) => update.mutate(input)}
                  onCancel={() => {
                    update.reset();
                    setEditing(false);
                  }}
                  autoFocus
                />
              </div>
            </>
          ) : (
            <>
              <h1 className="text-balance font-display text-h1 font-light tracking-[-0.01em] sm:text-display">
                {collection.name}
              </h1>
              <p className="mt-2 text-small text-mist">
                {countLabel(collection.image_count, IMAGE_FORMS)}
                {created ? <>, utworzona {created}</> : null}
              </p>
              {collection.description && (
                <p className="mt-4 max-w-[65ch] whitespace-pre-line text-lead text-paper/90">
                  {collection.description}
                </p>
              )}
            </>
          )}
        </div>
        {!editing && (
          <div className="flex flex-wrap items-start gap-3 lg:col-span-4 lg:justify-end">
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => {
                setStatus(null);
                setEditing(true);
              }}
            >
              Edytuj kolekcję
            </button>
            <button type="button" className="btn btn-danger" onClick={() => setConfirmDelete(true)}>
              Usuń kolekcję
            </button>
          </div>
        )}
      </header>

      <p role="status" className="mt-4 min-h-6 text-small text-oxygen">
        {status}
      </p>
      {removeItem.isError && (
        <p role="alert" className="mt-2 border-l-2 border-halpha pl-3 text-small">
          {errorMessage(removeItem.error)}
        </p>
      )}

      <div className="mt-6">
        {collection.images.length === 0 ? (
          <EmptyState
            title="Ta kolekcja jest pusta"
            action={
              <Link href="/" className="btn btn-quiet">
                Szukaj zdjęć
              </Link>
            }
          >
            Otwórz dowolne zdjęcie i wybierz „Dodaj do kolekcji”.
          </EmptyState>
        ) : (
          <ImageGrid label={`Zdjęcia w kolekcji ${collection.name}`}>
            {collection.images.map((image) => (
              <ImageTile
                key={image.id}
                image={image}
                showSource
                actions={
                  <button
                    type="button"
                    className="text-caption font-bold text-mist underline-offset-2 hover:text-halpha hover:underline disabled:opacity-50"
                    disabled={removingId === image.id}
                    onClick={() => removeItem.mutate(image)}
                    aria-label={`Usuń „${image.title}” z kolekcji`}
                  >
                    {removingId === image.id ? "Usuwanie…" : "Usuń z kolekcji"}
                  </button>
                }
              />
            ))}
          </ImageGrid>
        )}
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Usunąć kolekcję?"
        message={<>Kolekcja „{collection.name}” zniknie. Zdjęcia zostaną w bibliotece.</>}
        confirmLabel="Usuń kolekcję"
        pendingLabel="Usuwanie…"
        pending={removal.isPending}
        error={removal.isError ? errorMessage(removal.error) : null}
        onConfirm={() => removal.mutate()}
        onCancel={() => {
          removal.reset();
          setConfirmDelete(false);
        }}
      />
    </>
  );
}

export function CollectionDetailSkeleton() {
  return (
    <div role="status" aria-label="Wczytywanie kolekcji">
      <div className="skeleton h-4 w-32 rounded-[1px]" />
      <div className="skeleton mt-6 h-12 w-2/3 rounded-[2px]" />
      <div className="skeleton mt-3 h-3 w-40 rounded-[1px]" />
      <ul className="mt-12 grid grid-cols-[repeat(auto-fill,minmax(min(13.5rem,100%),1fr))] gap-x-5 gap-y-9">
        <TileSkeletons count={8} />
      </ul>
    </div>
  );
}
