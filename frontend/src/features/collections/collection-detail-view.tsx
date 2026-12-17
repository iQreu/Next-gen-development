"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Desk, SelectionBar, type Notice } from "@/components/ui/desk";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { SlideMount } from "@/components/ui/slide-mount";
import { EmptyState, ErrorState, SlidePlaceholder } from "@/components/ui/states";
import { deleteCollection, getCollection, queryKeys, type CollectionDetail, type Image } from "@/lib/api";
import { collectionPencil } from "@/lib/collection-pencil";
import { errorMessage } from "@/lib/errors";
import { IMAGE_FORMS, countLabel, formatDate } from "@/lib/format";
import { applyOverrides, useImageOverrides } from "@/lib/image-overrides";
import { deselectImages, useSelection } from "@/lib/selection";
import { setSequence } from "@/lib/sequence";
import { useDocumentTitle } from "@/lib/use-document-title";
import { setName } from "./collection-name";
import styles from "./collections.module.css";
import { announceDeleted } from "./farewell";
import { useTakeOut } from "./use-take-out";

const SlideShow = dynamic(() => import("./slide-show"), { ssr: false });
const EditCollectionDialog = dynamic(() => import("./edit-collection-dialog"), { ssr: false });
const AddToCollectionDialog = dynamic(() => import("./add-to-collection-dialog"), { ssr: false });

const NOT_FOUND = {
  title: "Nie ma takiej kolekcji",
  body: "Mogła zostać usunięta albo adres jest niepełny.",
  action: <ButtonLink href="/collections">Wszystkie kolekcje</ButtonLink>,
};

export function CollectionDetailView() {
  const params = useParams<{ id: string }>();
  // While the route is hidden the params may belong to another view: keep ours.
  const [param, setParam] = useState(params.id);
  if (params.id && params.id !== param) setParam(params.id);
  const id = Number(param);
  const validId = Number.isInteger(id) && id > 0;

  const detail = useQuery({
    queryKey: queryKeys.collection(id),
    queryFn: ({ signal }) => getCollection(id, signal),
    enabled: validId,
  });

  if (!validId) {
    return (
      <EmptyState page title={NOT_FOUND.title} action={NOT_FOUND.action}>
        {NOT_FOUND.body}
      </EmptyState>
    );
  }
  if (detail.data) return <OpenCollection key={id} collection={detail.data} />;
  if (detail.isError) {
    return (
      <ErrorState
        page
        error={detail.error}
        title="Nie udało się wczytać kolekcji"
        onRetry={() => void detail.refetch()}
        retrying={detail.isFetching}
        notFound={NOT_FOUND}
      />
    );
  }
  return <CollectionDetailViewFallback />;
}

type OpenDialog = "edit" | "delete" | "collect" | "show" | null;

function OpenCollection({ collection }: { collection: CollectionDetail }) {
  const router = useRouter();
  useDocumentTitle(`${collection.name} | ScienceNet`);
  const queryClient = useQueryClient();
  const overrides = useImageOverrides();
  const selection = useSelection();
  const { busy, takeOut, putBack } = useTakeOut(collection.id);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [used, setUsed] = useState<ReadonlySet<OpenDialog>>(() => new Set());
  const [notice, setNotice] = useState<Notice | null>(null);

  useLayoutEffect(
    () => () => {
      setDialog(null);
      setNotice(null);
    },
    [],
  );

  function show(next: OpenDialog) {
    setNotice(null);
    setUsed((current) => new Set(current).add(next));
    setDialog(next);
  }

  const removal = useMutation({
    mutationFn: () => deleteCollection(collection.id),
    onSuccess: () => {
      queryClient.setQueryData<{ id: number }[]>(queryKeys.collectionList, (list) =>
        list?.filter((item) => item.id !== collection.id),
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.collectionList });
      setDialog(null);
      announceDeleted(collection.name);
      router.replace("/collections");
      queryClient.removeQueries({ queryKey: queryKeys.collection(collection.id), exact: true });
    },
  });

  const images = applyOverrides(collection.images, overrides);
  const ids = images.map((image) => image.id);
  const marked = [...selection.values()];
  const markedHere = images.filter((image) => selection.has(image.id));

  async function remove(batch: Image[]) {
    setNotice(null);
    const { done, failed, reason } = await takeOut(batch);
    deselectImages(done.map((image) => image.id));
    const what = done.length === 1 ? `„${done[0].title}”` : countLabel(done.length, IMAGE_FORMS);
    setNotice({
      text:
        failed.length === 0
          ? `Wyjęto z kolekcji: ${what}.`
          : done.length > 0
            ? `Wyjęto ${done.length} z ${batch.length}. ${reason}`
            : `Nie udało się wyjąć zdjęć. ${reason}`,
      action: done.length > 0 && (
        <Button variant="plain" size="sm" onClick={() => void undo(done)}>
          Cofnij
        </Button>
      ),
    });
  }

  async function undo(batch: Image[]) {
    setNotice(null);
    const { failed, reason } = await putBack(batch);
    setNotice({
      text:
        failed.length === 0
          ? "Zdjęcia wróciły do kolekcji, na koniec."
          : `Nie udało się przywrócić: ${countLabel(failed.length, IMAGE_FORMS)}. ${reason}`,
    });
  }

  const openSlide = () =>
    setSequence({ kind: "collection", label: collection.name, href: `/collections/${collection.id}`, ids });

  const { size, style } = setName(collection.name);
  const created = formatDate(collection.created_at);

  return (
    <div className="page">
      <header className={styles.heading}>
        <div className={styles.underlined}>
          <h1 className={styles.name} data-size={size} style={style}>
            {collection.name}
          </h1>
          <PencilStroke color={collectionPencil(collection.id).color} />
        </div>
        <div className={styles.about}>
          <div>
            {collection.description && (
              <p className="max-w-[38rem] text-lg whitespace-pre-line">{collection.description}</p>
            )}
            <p className={`type-narrow text-lg text-fg-soft ${collection.description ? "mt-3" : ""}`}>
              {images.length === 0 ? "Jeszcze pusta" : countLabel(images.length, IMAGE_FORMS)}
              {created && `, założona ${created}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {images.length > 0 && (
              <Button variant="primary" icon="play" onClick={() => show("show")}>
                Pokaz
              </Button>
            )}
            <Button icon="edit" onClick={() => show("edit")}>
              Edytuj
            </Button>
            <Button variant="danger" icon="trash" onClick={() => show("delete")}>
              Usuń<span className="sr-only"> kolekcję</span>
            </Button>
          </div>
        </div>
      </header>

      {images.length === 0 ? (
        <EmptyState
          className="mt-8"
          title="Nie ma tu jeszcze zdjęć"
          action={
            <>
              <ButtonLink href="/" icon="search">
                Szukaj zdjęć
              </ButtonLink>
              <ButtonLink href="/library">Otwórz bibliotekę</ButtonLink>
            </>
          }
        >
          Zaznacz zdjęcia na stole albo w bibliotece i wybierz „Dodaj do kolekcji”.
        </EmptyState>
      ) : (
        <ul className={styles.grid} aria-label={`Zdjęcia w kolekcji ${collection.name}`}>
          {images.map((image) => (
            <li key={image.id}>
              <SlideMount image={image} href={`/image/${image.id}`} onOpen={openSlide} selectable>
                <button
                  type="button"
                  className={styles.takeOut}
                  disabled={busy}
                  title="Wyjmij z kolekcji"
                  aria-label={`Wyjmij z kolekcji: ${image.title}`}
                  onClick={() => void remove([image])}
                >
                  <span>
                    <Icon name="close" size={14} strokeWidth={2.2} />
                  </span>
                </button>
              </SlideMount>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-10">
        <Link href="/collections" className="link inline-flex min-h-11 items-center">
          Wszystkie kolekcje
        </Link>
      </p>
      {marked.length > 0 && <div className="h-28" />}

      <Desk notice={notice} onDismiss={() => setNotice(null)}>
        <SelectionBar count={marked.length} hidden={marked.length - markedHere.length}>
          <Button onClick={() => show("collect")}>Dodaj do innej</Button>
          <Button
            variant="primary"
            disabled={markedHere.length === 0}
            pending={busy && "Wyjmowanie…"}
            onClick={() => void remove(markedHere)}
          >
            Wyjmij z kolekcji
          </Button>
        </SelectionBar>
      </Desk>

      {used.has("edit") && (
        <EditCollectionDialog
          collection={collection}
          open={dialog === "edit"}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            setNotice({ text: "Zapisano zmiany." });
          }}
        />
      )}
      <ConfirmDialog
        open={dialog === "delete"}
        title="Usunąć kolekcję?"
        message={
          <>
            <strong className="font-semibold">{collection.name}</strong> zniknie z listy kolekcji. Zdjęcia zostaną w
            bibliotece.
          </>
        }
        confirmLabel="Usuń kolekcję"
        pendingLabel="Usuwanie…"
        pending={removal.isPending}
        error={removal.isError ? errorMessage(removal.error) : null}
        onConfirm={() => removal.mutate()}
        onCancel={() => {
          removal.reset();
          setDialog(null);
        }}
      />
      {used.has("collect") && (
        <AddToCollectionDialog images={marked} open={dialog === "collect"} onClose={() => setDialog(null)} />
      )}
      {dialog === "show" && <SlideShow name={collection.name} images={images} onClose={() => setDialog(null)} />}
    </div>
  );
}

/** The name underlined by hand, in the collection's pencil. */
function PencilStroke({ color }: { color: string }) {
  return (
    <svg className={styles.stroke} viewBox="0 0 336 14" preserveAspectRatio="none" stroke={color} aria-hidden="true">
      <path vectorEffect="non-scaling-stroke" strokeWidth={3.8} strokeOpacity={0.86} d="M3 8.5C48 4.6 92 4.2 139 5.4c62 1.6 121 3.3 194-.9" />
      <path vectorEffect="non-scaling-stroke" strokeWidth={2.4} strokeOpacity={0.7} d="M9 9.4C70 6.6 120 6 171 7.2c57 1.3 104 2 148-.4" />
    </svg>
  );
}

export function CollectionDetailViewFallback() {
  return (
    <div className="page" role="status" aria-label="Wczytywanie kolekcji">
      <div className="h-24" />
      <div className={styles.grid}>
        {Array.from({ length: 6 }, (_, i) => (
          <SlidePlaceholder key={i} />
        ))}
      </div>
    </div>
  );
}
