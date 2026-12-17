"use client";

import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Desk, type Notice } from "@/components/ui/desk";
import { ErrorState } from "@/components/ui/states";
import { getCollection, listCollections, queryKeys, type Collection } from "@/lib/api";
import { COLLECTION_FORMS, IMAGE_FORMS, countLabel } from "@/lib/format";
import { applyOverrides, useImageOverrides } from "@/lib/image-overrides";
import { useNearViewport } from "@/lib/viewport";
import { setName } from "./collection-name";
import styles from "./collections.module.css";
import { announceDeleted, forgetDeletedOnLeave, useDeletedName } from "./farewell";
import { SlideFan } from "./slide-fan";

const NewCollection = dynamic(() => import("./new-collection"), { ssr: false });

export function CollectionsView() {
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<Collection | null>(null);
  const deleted = useDeletedName();
  const addButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const list = useQuery({
    queryKey: queryKeys.collectionList,
    queryFn: ({ signal }) => listCollections(signal),
  });

  useLayoutEffect(
    () => () => {
      setCreating(false);
      setCreated(null);
    },
    [],
  );
  useEffect(() => {
    if (deleted === null) return;
    // The button that was pressed went away with the other view.
    heading.current?.focus();
    return forgetDeletedOnLeave();
  }, [deleted]);

  const empty = list.data?.length === 0;
  const notice: Notice | null = created
    ? {
        text: `Utworzono kolekcję „${created.name}”. Zaznacz zdjęcia w bibliotece, żeby je tu dodać.`,
        action: (
          <ButtonLink href="/library" variant="plain" size="sm">
            Biblioteka
          </ButtonLink>
        ),
      }
    : deleted !== null
      ? { text: `Usunięto kolekcję „${deleted}”.` }
      : null;

  return (
    <div className="page">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-x-3.5">
          <h1 ref={heading} tabIndex={-1} className="type-wide text-3xl">
            Kolekcje
          </h1>
          {list.data && !empty && (
            <p className="type-narrow text-lg text-fg-soft">{countLabel(list.data.length, COLLECTION_FORMS)}</p>
          )}
        </div>
        {!empty && !creating && (
          <Button ref={addButton} variant="primary" icon="plus" onClick={() => setCreating(true)}>
            Nowa kolekcja
          </Button>
        )}
      </header>

      {list.isPending ? (
        <PendingRows />
      ) : !list.data ? (
        <ErrorState
          className="mt-8"
          error={list.error}
          title="Nie udało się wczytać kolekcji"
          onRetry={() => void list.refetch()}
          retrying={list.isFetching}
        />
      ) : (
        <>
          {empty && (
            <p className="mt-4 max-w-[34rem] text-lg text-fg-soft">
              Kolekcja to zestaw zdjęć na jeden temat, który potem obejrzysz jako pokaz. Nie masz jeszcze żadnej: nazwij
              pierwszą.
            </p>
          )}
          <div className={styles.rows}>
            {(creating || empty) && (
              <NewCollection
                autoFocus={creating}
                onCancel={
                  empty
                    ? undefined
                    : () => {
                        setCreating(false);
                        // The button comes back in the same commit.
                        requestAnimationFrame(() => addButton.current?.focus());
                      }
                }
                onCreated={(collection) => {
                  setCreating(false);
                  setCreated(collection);
                }}
              />
            )}
            {list.data.length > 0 && (
              <ul className="contents">
                {list.data.map((collection) => (
                  <CollectionRow key={collection.id} collection={collection} focus={collection.id === created?.id} />
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      <Desk
        notice={notice}
        onDismiss={() => {
          setCreated(null);
          announceDeleted(null);
        }}
      />
    </div>
  );
}

function CollectionRow({ collection, focus }: { collection: Collection; focus: boolean }) {
  const [frame, setFrame] = useState<HTMLLIElement | null>(null);
  const near = useNearViewport(frame, "400px");
  const link = useRef<HTMLAnchorElement>(null);
  const overrides = useImageOverrides();

  // The list carries only a cover. The slides for the fan are fetched when the
  // row is close to the screen, which also makes opening the collection instant.
  const detail = useQuery({
    queryKey: queryKeys.collection(collection.id),
    queryFn: ({ signal }) => getCollection(collection.id, signal),
    enabled: near && collection.image_count > 0,
  });
  const images = detail.data && applyOverrides(detail.data.images, overrides);

  useEffect(() => {
    if (focus) link.current?.focus();
  }, [focus]);

  const { size, style } = setName(collection.name);
  return (
    <li ref={setFrame} className={styles.row}>
      <SlideFan collection={collection} images={images} />
      <div className={styles.label}>
        <h2>
          <Link
            ref={link}
            href={`/collections/${collection.id}`}
            className={`${styles.name} ${styles.rowLink}`}
            data-size={size}
            style={style}
          >
            {collection.name}
          </Link>
        </h2>
        <p className="type-narrow mt-1.5 text-lg text-fg-soft">
          {collection.image_count === 0 ? "Jeszcze pusta" : countLabel(collection.image_count, IMAGE_FORMS)}
        </p>
        {collection.description && <p className={styles.description}>{collection.description}</p>}
      </div>
    </li>
  );
}

function PendingRows() {
  return (
    <div className={styles.rows} role="status" aria-label="Wczytywanie kolekcji">
      {[0, 1, 2].map((row) => (
        <div key={row} className={styles.row}>
          <SlideFan collection={{ ...PENDING, id: row + 1 }} images={undefined} />
        </div>
      ))}
    </div>
  );
}

const PENDING: Collection = {
  id: 0,
  name: "",
  description: null,
  image_count: 4,
  cover_src: null,
  created_at: "",
  updated_at: "",
};

export function CollectionsViewFallback() {
  return (
    <div className="page" aria-busy="true">
      <h1 className="type-wide text-3xl">Kolekcje</h1>
    </div>
  );
}
