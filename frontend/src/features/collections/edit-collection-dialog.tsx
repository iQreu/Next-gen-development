"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { queryKeys, updateCollection, type Collection, type CollectionDetail, type CollectionInput } from "@/lib/api";
import { CollectionFields, NAME_REQUIRED, toCollectionInput, type CollectionValues } from "./collection-fields";

export interface EditCollectionDialogProps {
  collection: Collection;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

/** Load it lazily, on the first "Edytuj". */
export default function EditCollectionDialog({ collection, open, onClose, onSaved }: EditCollectionDialogProps) {
  const queryClient = useQueryClient();
  const formId = useId();
  const mutation = useMutation({
    mutationFn: (input: CollectionInput) => updateCollection(collection.id, input),
    onSuccess: (updated) => {
      queryClient.setQueryData<CollectionDetail>(queryKeys.collection(collection.id), (old) =>
        old ? { ...old, ...updated } : old,
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.collectionList });
      onSaved();
    },
  });

  function close() {
    mutation.reset();
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      busy={mutation.isPending}
      title="Edytuj kolekcję"
      footer={
        <>
          <Button onClick={close} disabled={mutation.isPending}>
            Anuluj
          </Button>
          <Button type="submit" form={formId} variant="primary" pending={mutation.isPending && "Zapisywanie…"}>
            Zapisz zmiany
          </Button>
        </>
      }
    >
      <EditForm id={formId} collection={collection} error={mutation.error} onSubmit={(input) => mutation.mutate(input)} />
    </Dialog>
  );
}

// Mounted with the dialog's content, so it starts from the saved values every time.
function EditForm({
  id,
  collection,
  error,
  onSubmit,
}: {
  id: string;
  collection: Collection;
  error: unknown;
  onSubmit: (input: CollectionInput) => void;
}) {
  const [values, setValues] = useState<CollectionValues>({
    name: collection.name,
    description: collection.description ?? "",
  });
  const [nameError, setNameError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!values.name.trim()) {
      setNameError(NAME_REQUIRED);
      event.currentTarget.querySelector<HTMLElement>("[data-autofocus]")?.focus();
      return;
    }
    onSubmit(toCollectionInput(values));
  }

  return (
    <form id={id} onSubmit={handleSubmit} noValidate>
      <CollectionFields
        values={values}
        onChange={(next) => {
          setValues(next);
          setNameError(null);
        }}
        nameError={nameError}
        error={error}
      />
    </form>
  );
}
