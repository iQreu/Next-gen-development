"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormError, TextField } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { PencilSwatch } from "@/components/ui/pencil-mark";
import { ErrorState, LoadingNote } from "@/components/ui/states";
import {
  addCollectionItem,
  createCollection,
  listCollections,
  queryKeys,
  type Collection,
  type CollectionDetail,
  type Image,
} from "@/lib/api";
import { runEach, type BatchResult } from "@/lib/batch";
import { collectionPencil } from "@/lib/collection-pencil";
import { errorMessage } from "@/lib/errors";
import { IMAGE_FORMS, countLabel } from "@/lib/format";

export interface AddToCollectionDialogProps {
  /** One or many; all go to the collection the user picks. */
  images: Image[];
  open: boolean;
  onClose: () => void;
  /** After each successful addition (also a partial one), e.g. to clear the selection. */
  onAdded?: (collection: Pick<Collection, "id" | "name">, added: Image[]) => void;
}

interface Job {
  collectionId: number;
  done: number;
  total: number;
}

/** Load it lazily: const AddToCollectionDialog = dynamic(() => import("…/add-to-collection-dialog")). */
export default function AddToCollectionDialog({ images, open, onClose, onAdded }: AddToCollectionDialogProps) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      busy={busy}
      title="Dodaj do kolekcji"
      description={
        images.length === 1 ? `Wybrane zdjęcie: ${images[0].title}` : `Wybrane: ${countLabel(images.length, IMAGE_FORMS)}`
      }
      footer={
        <>
          <Link href="/collections" className="link mr-auto self-center text-sm" onClick={onClose}>
            Wszystkie kolekcje
          </Link>
          <Button onClick={onClose} disabled={busy} data-autofocus="">
            Gotowe
          </Button>
        </>
      }
    >
      <CollectionPicker images={images} busy={busy} onBusyChange={setBusy} onAdded={onAdded} />
    </Dialog>
  );
}

interface PickerProps extends Pick<AddToCollectionDialogProps, "images" | "onAdded"> {
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
}

// Separate from the dialog so its state starts fresh on every opening.
function CollectionPicker({ images, busy, onBusyChange, onAdded }: PickerProps) {
  const queryClient = useQueryClient();
  const [outcomes, setOutcomes] = useState<ReadonlyMap<number, BatchResult<Image>>>(() => new Map());
  const [job, setJob] = useState<Job | null>(null);
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);

  const collections = useQuery({
    queryKey: queryKeys.collectionList,
    queryFn: ({ signal }) => listCollections(signal),
  });

  async function add(collection: Pick<Collection, "id" | "name">, batch: Image[]) {
    const result = await runEach(
      batch,
      async (image) => {
        queryClient.setQueryData<CollectionDetail>(
          queryKeys.collection(collection.id),
          await addCollectionItem(collection.id, image.id),
        );
      },
      (done, total) => setJob({ collectionId: collection.id, done, total }),
    );
    await queryClient.invalidateQueries({ queryKey: queryKeys.collectionList });
    setOutcomes((current) => {
      const before = current.get(collection.id)?.done ?? [];
      return new Map(current).set(collection.id, { ...result, done: [...before, ...result.done] });
    });
    if (result.done.length > 0) onAdded?.(collection, result.done);
  }

  async function run(work: () => Promise<void>) {
    onBusyChange(true);
    try {
      await work();
    } finally {
      setJob(null);
      onBusyChange(false);
    }
  }

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError("Podaj nazwę kolekcji.");
      return;
    }
    setNameError(null);
    setCreateError(null);
    void run(async () => {
      let created: Collection;
      try {
        created = await createCollection({ name: trimmed });
      } catch (error) {
        setCreateError(errorMessage(error));
        return;
      }
      setName("");
      await add(created, images);
    });
  }

  return (
    <>
      {collections.isPending ? (
        <LoadingNote>Wczytywanie kolekcji…</LoadingNote>
      ) : collections.isError ? (
        <ErrorState
          error={collections.error}
          title="Nie udało się wczytać kolekcji"
          onRetry={() => void collections.refetch()}
          retrying={collections.isFetching}
        />
      ) : collections.data.length === 0 ? (
        <p className="text-fg-soft">Nie masz jeszcze żadnej kolekcji. Nazwij pierwszą, a zdjęcia od razu do niej trafią.</p>
      ) : (
        <ul className="-mx-2">
          {collections.data.map((collection) => (
            <CollectionRow
              key={collection.id}
              collection={collection}
              outcome={outcomes.get(collection.id)}
              job={job?.collectionId === collection.id ? job : null}
              disabled={busy}
              onAdd={(retry) => void run(() => add(collection, retry ?? images))}
            />
          ))}
        </ul>
      )}

      <form onSubmit={handleCreate} noValidate className="mt-5 border-t border-line pt-5">
        <div className="flex items-end gap-3">
          <TextField
            label="Nowa kolekcja"
            placeholder="np. Wulkany"
            maxLength={120}
            autoComplete="off"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="min-w-0 flex-1"
          />
          <Button type="submit" disabled={busy} className="!min-h-11">
            Utwórz i dodaj
          </Button>
        </div>
        <FormError className="mt-2" message={nameError ?? createError} />
      </form>
    </>
  );
}

interface RowProps {
  collection: Collection;
  outcome: BatchResult<Image> | undefined;
  job: Job | null;
  disabled: boolean;
  /** With a list: only those (retry). Without: everything. */
  onAdd: (retry?: Image[]) => void;
}

function CollectionRow({ collection, outcome, job, disabled, onAdd }: RowProps) {
  const failed = outcome?.failed ?? [];
  const complete = outcome !== undefined && failed.length === 0;
  return (
    <li className="rounded-control px-2 py-1.5">
      <div className="flex min-h-11 items-center gap-3.5">
        <PencilSwatch color={collectionPencil(collection.id).color} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold leading-tight" title={collection.name}>
            {collection.name}
          </p>
          <p className="type-narrow text-sm text-fg-soft">{countLabel(collection.image_count, IMAGE_FORMS)}</p>
        </div>
        <div role="status" className="contents">
          {job ? (
            <span className="text-sm text-fg-soft tabular-nums">
              {job.total > 1 ? `Dodawanie ${job.done + 1} z ${job.total}` : "Dodawanie…"}
            </span>
          ) : complete ? (
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <Icon name="check" size={18} />
              Dodano
              <span className="sr-only"> do kolekcji {collection.name}</span>
            </span>
          ) : null}
        </div>
        {!job && !complete && (
          <Button
            size="sm"
            disabled={disabled}
            onClick={() => onAdd(failed.length > 0 ? failed : undefined)}
            aria-label={
              failed.length > 0
                ? `Ponów dodawanie do kolekcji ${collection.name}`
                : `Dodaj do kolekcji ${collection.name}`
            }
          >
            {failed.length > 0 ? "Ponów" : "Dodaj"}
          </Button>
        )}
      </div>
      {outcome && failed.length > 0 && !job && (
        <FormError
          className="mb-1 ml-[2.125rem]"
          message={
            <>
              {outcome.done.length > 0
                ? `Dodano ${outcome.done.length} z ${outcome.done.length + failed.length}. Bez: ${titles(failed)}.`
                : "Nie udało się dodać."}{" "}
              {outcome.reason}
            </>
          }
        />
      )}
    </li>
  );
}

function titles(images: Image[]): string {
  const shown = images.slice(0, 3).map((image) => `„${image.title}”`).join(", ");
  return images.length > 3 ? `${shown} i ${images.length - 3} innych` : shown;
}
