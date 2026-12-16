"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  addCollectionItem,
  createCollection,
  listCollections,
  queryKeys,
  type CollectionDetail,
} from "@/lib/api";
import { IMAGE_FORMS, countLabel } from "@/lib/format";
import { Dialog } from "./dialog";
import { FormError, TextField } from "./form-fields";
import { ErrorState, LoadingState, errorMessage } from "./states";

export interface AddToCollectionDialogProps {
  open: boolean;
  imageId: number;
  imageTitle: string;
  onClose: () => void;
}

export default function AddToCollectionDialog({ open, imageId, imageTitle, onClose }: AddToCollectionDialogProps) {
  const queryClient = useQueryClient();
  const [added, setAdded] = useState<ReadonlySet<number>>(() => new Set());
  const [newName, setNewName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);

  const collections = useQuery({
    queryKey: queryKeys.collectionList,
    queryFn: ({ signal }) => listCollections(signal),
    enabled: open,
  });

  const onAdded = (detail: CollectionDetail) => {
    queryClient.setQueryData(queryKeys.collection(detail.id), detail);
    void queryClient.invalidateQueries({ queryKey: queryKeys.collectionList });
    setAdded((current) => new Set(current).add(detail.id));
  };

  const addMutation = useMutation({
    mutationFn: (collectionId: number) => addCollectionItem(collectionId, imageId),
    onSuccess: onAdded,
  });

  const createAndAdd = useMutation({
    mutationFn: async (name: string) => {
      const collection = await createCollection({ name });
      return addCollectionItem(collection.id, imageId);
    },
    onSuccess: (detail) => {
      onAdded(detail);
      setNewName("");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.collectionList });
    },
  });

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = newName.trim();
    if (!name) {
      setNameError("Podaj nazwę kolekcji.");
      return;
    }
    if (name.length > 120) {
      setNameError("Nazwa może mieć najwyżej 120 znaków.");
      return;
    }
    setNameError(null);
    createAndAdd.mutate(name);
  }

  const pendingId = addMutation.isPending ? addMutation.variables : null;
  const busy = addMutation.isPending || createAndAdd.isPending;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Dodaj do kolekcji"
      description={<>Wybierz kolekcję dla zdjęcia „{imageTitle}”.</>}
      busy={busy}
    >
      {collections.isPending ? (
        <LoadingState label="Wczytywanie kolekcji…" className="py-4" />
      ) : collections.isError ? (
        <ErrorState error={collections.error} compact onRetry={() => void collections.refetch()} />
      ) : collections.data.length === 0 ? (
        <p className="text-mist">Nie masz jeszcze kolekcji. Utwórz pierwszą poniżej.</p>
      ) : (
        <ul className="divide-y divide-rule border-y border-rule">
          {collections.data.map((collection) => {
            const isAdded = added.has(collection.id);
            return (
              <li key={collection.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="truncate font-bold">{collection.name}</p>
                  <p className="text-caption text-mist">{countLabel(collection.image_count, IMAGE_FORMS)}</p>
                </div>
                {isAdded ? (
                  <span className="inline-flex items-center gap-2 text-small font-bold text-oxygen">
                    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                      <path d="M2 7.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="1.8" />
                    </svg>
                    Dodano
                  </span>
                ) : (
                  <button
                    type="button"
                    className="btn btn-quiet"
                    disabled={busy}
                    onClick={() => addMutation.mutate(collection.id)}
                    aria-label={`Dodaj do kolekcji ${collection.name}`}
                  >
                    {pendingId === collection.id ? "Dodawanie…" : "Dodaj"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <FormError className="mt-4" message={addMutation.isError ? errorMessage(addMutation.error) : null} />

      <form onSubmit={handleCreate} noValidate className="mt-6 space-y-3">
        <TextField
          label="Nowa kolekcja"
          maxLength={120}
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
          error={nameError}
          placeholder="np. Księżyce Jowisza"
        />
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {createAndAdd.isPending ? "Tworzenie…" : "Utwórz i dodaj"}
        </button>
      </form>
      <FormError className="mt-3" message={createAndAdd.isError ? errorMessage(createAndAdd.error) : null} />

      <div className="mt-6 flex items-center justify-between gap-4 border-t border-rule pt-4">
        <Link href="/collections" className="link text-small" onClick={onClose}>
          Zarządzaj kolekcjami
        </Link>
        <button type="button" className="btn btn-quiet" onClick={onClose} data-autofocus>
          Gotowe
        </button>
      </div>
    </Dialog>
  );
}
