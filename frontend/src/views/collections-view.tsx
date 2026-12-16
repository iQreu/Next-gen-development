"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useId, useState } from "react";
import { CollectionForm } from "@/components/collection-form";
import { LazyImage } from "@/components/lazy-image";
import { EmptyState, ErrorState, errorMessage } from "@/components/states";
import { createCollection, listCollections, mediaUrl, queryKeys, type Collection } from "@/lib/api";
import { COLLECTION_FORMS, IMAGE_FORMS, countLabel } from "@/lib/format";

export function CollectionsView() {
  const queryClient = useQueryClient();
  const formHeadingId = useId();
  const [formKey, setFormKey] = useState(0);
  const [status, setStatus] = useState<string | null>(null);

  const collections = useQuery({
    queryKey: queryKeys.collectionList,
    queryFn: ({ signal }) => listCollections(signal),
  });

  const create = useMutation({
    mutationFn: createCollection,
    onSuccess: (collection) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.collectionList });
      setFormKey((key) => key + 1);
      setStatus(`Utworzono kolekcję „${collection.name}”.`);
    },
  });

  return (
    <>
      <header>
        <h1 className="font-display text-h1 font-light tracking-[-0.01em] sm:text-display">Kolekcje</h1>
        <p className="mt-3 max-w-[60ch] text-lead text-mist">
          Własne zestawy zdjęć: tematy do zajęć, ulubione kadry, materiały do artykułu.
        </p>
      </header>

      <div className="mt-10 grid gap-12 lg:grid-cols-12">
        <section aria-label="Twoje kolekcje" className="lg:col-span-8">
          <p role="status" className="min-h-6 text-small text-mist">
            {collections.data ? countLabel(collections.data.length, COLLECTION_FORMS) : null}
          </p>
          {collections.isPending ? (
            <CollectionCardsSkeleton />
          ) : collections.isError ? (
            <ErrorState error={collections.error} onRetry={() => void collections.refetch()} />
          ) : collections.data.length === 0 ? (
            <EmptyState title="Nie masz jeszcze kolekcji" className="mt-2">
              Utwórz pierwszą w formularzu obok, a potem dodawaj do niej zdjęcia z widoku szczegółów.
            </EmptyState>
          ) : (
            <ul className="mt-2 grid gap-x-6 gap-y-10 sm:grid-cols-2">
              {collections.data.map((collection) => (
                <CollectionCard key={collection.id} collection={collection} />
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby={formHeadingId} className="lg:col-span-4">
          <div className="rounded-lg border border-rule bg-raised/40 p-6 lg:sticky lg:top-24">
            <h2 id={formHeadingId} className="font-display text-h2 font-light">
              Nowa kolekcja
            </h2>
            <div className="mt-5">
              <CollectionForm
                key={formKey}
                submitLabel="Utwórz kolekcję"
                pendingLabel="Tworzenie…"
                pending={create.isPending}
                error={create.isError ? errorMessage(create.error) : null}
                onSubmit={(input) => {
                  setStatus(null);
                  create.mutate(input);
                }}
              />
            </div>
            <p role="status" className="mt-3 min-h-6 text-small text-oxygen">
              {status}
            </p>
          </div>
        </section>
      </div>
    </>
  );
}

function CollectionCard({ collection }: { collection: Collection }) {
  const cover = mediaUrl(collection.cover_src);
  return (
    <li>
      <Link href={`/collections/${collection.id}`} className="group block rounded-[2px]">
        {cover ? (
          <LazyImage
            src={cover}
            alt=""
            className="aspect-[16/10] rounded-[2px] ring-1 ring-rule group-hover:ring-2 group-hover:ring-sodium"
          />
        ) : (
          <div className="flex aspect-[16/10] items-center justify-center rounded-[2px] bg-plate text-small text-mist ring-1 ring-rule group-hover:ring-2 group-hover:ring-sodium">
            Pusta kolekcja
          </div>
        )}
        <h3 className="mt-3 font-display text-h3 font-normal group-hover:underline group-hover:decoration-sodium group-hover:underline-offset-4">
          {collection.name}
        </h3>
        <p className="text-caption text-mist">{countLabel(collection.image_count, IMAGE_FORMS)}</p>
        {collection.description && (
          <p className="mt-1.5 line-clamp-2 text-small text-mist">{collection.description}</p>
        )}
      </Link>
    </li>
  );
}

function CollectionCardsSkeleton() {
  return (
    <ul className="mt-2 grid gap-x-6 gap-y-10 sm:grid-cols-2" aria-hidden="true">
      {Array.from({ length: 4 }, (_, i) => (
        <li key={i}>
          <div className="skeleton aspect-[16/10] rounded-[2px]" />
          <div className="skeleton mt-3 h-5 w-1/2 rounded-[1px]" />
          <div className="skeleton mt-2 h-3 w-1/4 rounded-[1px]" />
        </li>
      ))}
    </ul>
  );
}
