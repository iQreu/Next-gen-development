"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormError, TextAreaField, TextField } from "@/components/ui/field";
import { patchImage, queryKeys, type Image, type ImagePatchInput } from "@/lib/api";
import { errorMessage, fieldErrors } from "@/lib/errors";
import { refreshImageLists } from "@/lib/image-cache";
import { markImageUpdated } from "@/lib/image-overrides";
import { editPatch, editValues, toEditErrors, validateEdit, type EditErrors, type EditValues } from "./image-edit";

export interface ImageEditSheetProps {
  image: Image;
  /** Closed without saving, or with nothing to save. */
  onClose: () => void;
  onSaved: (image: Image) => void;
}

/** Mount it to open it. Covers the panel, not the photo. */
export default function ImageEditSheet({ image, onClose, onSaved }: ImageEditSheetProps) {
  const queryClient = useQueryClient();
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const isUserImage = image.source === "user";
  // The copy the inputs started from; see editPatch.
  const [before] = useState(() => editValues(image));
  const [values, setValues] = useState(before);
  const [errors, setErrors] = useState<EditErrors>({});
  const [leaving, setLeaving] = useState(false);

  const mutation = useMutation({
    mutationFn: (patch: ImagePatchInput) => patchImage(image.id, patch),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.image(updated.id), updated);
      markImageUpdated(updated);
      refreshImageLists(queryClient);
      onSaved(updated);
    },
    onError: (error) => setErrors(toEditErrors(fieldErrors(error))),
  });
  const unplaced = mutation.isError && Object.keys(toEditErrors(fieldErrors(mutation.error))).length === 0;
  const pending = mutation.isPending;

  useEffect(() => {
    if (Object.keys(errors).length > 0) {
      const invalid = formRef.current?.querySelector<HTMLElement>("[aria-invalid]");
      invalid?.focus({ preventScroll: true });
      // Centred, so the message under the field is in sight too.
      invalid?.scrollIntoView({ block: "center" });
    }
  }, [errors]);

  const field = (key: keyof EditValues) => ({
    value: values[key],
    error: errors[key],
    onChange: (event: { target: { value: string } }) => {
      const { value } = event.target;
      setLeaving(false);
      setValues((current) => ({ ...current, [key]: value }));
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validateEdit(values, isUserImage);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const patch = editPatch(before, values, isUserImage);
    if (Object.keys(patch).length === 0) onClose();
    else mutation.mutate(patch);
  }

  /** Escape or a stray click must not throw typed text away. */
  function requestClose() {
    if (leaving || Object.keys(editPatch(before, values, isUserImage)).length === 0) onClose();
    else setLeaving(true);
  }

  return (
    <Dialog
      open
      variant="sheet"
      title="Edytuj zdjęcie"
      description={
        isUserImage
          ? undefined
          : "Zdjęcie pochodzi z NASA. Twoje poprawki zostaną, nawet gdy pobierzemy je stamtąd ponownie."
      }
      busy={pending}
      onClose={requestClose}
      footer={
        leaving ? (
          <>
            <p role="alert" className="mr-auto self-center text-sm">
              Masz niezapisane zmiany.
            </p>
            <Button variant="danger" onClick={onClose}>
              Odrzuć
            </Button>
            <Button variant="primary" onClick={() => setLeaving(false)}>
              Edytuj dalej
            </Button>
          </>
        ) : (
          <>
            <Button onClick={onClose} disabled={pending}>
              Anuluj
            </Button>
            <Button variant="primary" type="submit" form={formId} pending={pending && "Zapisywanie…"}>
              Zapisz zmiany
            </Button>
          </>
        )
      }
    >
      <form id={formId} ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-5">
        <TextField label="Tytuł" required data-autofocus="" {...field("title")} />
        <TextAreaField label="Opis" rows={8} maxLength={50_000} {...field("description")} />
        <TextField label="Słowa kluczowe" hint="Oddziel je przecinkami." {...field("keywords")} />
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField label="Data wykonania" type="date" {...field("date")} />
          <TextField label="Ośrodek" maxLength={100} placeholder="Np. JPL" {...field("center")} />
        </div>
        <TextField label="Autor zdjęcia" maxLength={300} {...field("photographer")} />
        {isUserImage && (
          <>
            <TextField
              label="Adres zdjęcia"
              type="url"
              required
              hint="Bezpośredni link do pliku JPG lub PNG."
              maxLength={2000}
              {...field("image_url")}
            />
            <TextField
              label="Adres miniatury"
              type="url"
              hint="Opcjonalnie. Bez niej na slajdzie będzie pełne zdjęcie."
              maxLength={2000}
              {...field("thumb_url")}
            />
          </>
        )}
        <FormError message={unplaced ? errorMessage(mutation.error) : null} />
      </form>
    </Dialog>
  );
}
