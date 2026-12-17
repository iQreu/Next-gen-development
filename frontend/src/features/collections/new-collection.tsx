"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { EmptyMount } from "@/components/ui/states";
import { createCollection, queryKeys, type Collection } from "@/lib/api";
import { CollectionFields, NAME_REQUIRED, toCollectionInput, type CollectionValues } from "./collection-fields";
import styles from "./collections.module.css";

export interface NewCollectionProps {
  /** Left out when there is nothing to go back to: the very first collection. */
  onCancel?: () => void;
  onCreated: (collection: Collection) => void;
  autoFocus?: boolean;
}

/** A row of the list that is still empty: an empty mount and the name written straight in. Load it lazily. */
export default function NewCollection({ onCancel, onCreated, autoFocus = false }: NewCollectionProps) {
  const queryClient = useQueryClient();
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<CollectionValues>({ name: "", description: "" });
  const [nameError, setNameError] = useState<string | null>(null);

  const focusName = () => form.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
  useEffect(() => {
    if (autoFocus) focusName();
  }, [autoFocus]);

  const mutation = useMutation({
    mutationFn: createCollection,
    onSuccess: (created) => {
      queryClient.setQueryData<Collection[]>(queryKeys.collectionList, (list) => list && [created, ...list]);
      void queryClient.invalidateQueries({ queryKey: queryKeys.collectionList });
      setValues({ name: "", description: "" });
      onCreated(created);
    },
    onError: focusName,
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    if (!values.name.trim()) {
      setNameError(NAME_REQUIRED);
      focusName();
      return;
    }
    mutation.mutate(toCollectionInput(values));
  }

  return (
    <form
      ref={form}
      onSubmit={handleSubmit}
      noValidate
      className={styles.row}
      aria-label="Nowa kolekcja"
      onKeyDown={(event) => {
        if (event.key === "Escape" && onCancel && !mutation.isPending) onCancel();
      }}
    >
      <div className={styles.fan} inert>
        <div className={styles.fanSlide}>
          <EmptyMount />
        </div>
      </div>
      <div className="w-full max-w-[40rem]">
        <CollectionFields
          large
          values={values}
          onChange={(next) => {
            setValues(next);
            setNameError(null);
          }}
          nameError={nameError}
          error={mutation.error}
        />
        <div className="mt-5 flex flex-wrap gap-3">
          <Button type="submit" variant="primary" pending={mutation.isPending && "Tworzenie…"}>
            Utwórz kolekcję
          </Button>
          {onCancel && (
            <Button onClick={onCancel} disabled={mutation.isPending}>
              Anuluj
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
