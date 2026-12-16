"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { patchImage, queryKeys, type Image, type ImagePatchInput } from "@/lib/api";
import { isHttpUrl } from "@/lib/format";
import { markImageUpdated } from "@/lib/image-overrides";
import { errorMessage } from "./states";
import {
  FormError,
  TextAreaField,
  TextField,
  dateInputToIso,
  emptyToNull,
  isoToDateInput,
  parseKeywords,
} from "./form-fields";

interface Values {
  title: string;
  description: string;
  keywords: string;
  center: string;
  photographer: string;
  date: string;
  image_url: string;
  thumb_url: string;
}

type Errors = Partial<Record<keyof Values, string>>;

function initialValues(image: Image): Values {
  return {
    title: image.title,
    description: image.description ?? "",
    keywords: image.keywords.join(", "),
    center: image.center ?? "",
    photographer: image.photographer ?? "",
    date: isoToDateInput(image.date_created),
    image_url: image.image_url ?? "",
    thumb_url: image.thumb_url ?? "",
  };
}

function validate(values: Values, isUserImage: boolean): Errors {
  const errors: Errors = {};
  const title = values.title.trim();
  if (!title) errors.title = "Podaj tytuł.";
  else if (title.length > 300) errors.title = "Tytuł może mieć najwyżej 300 znaków.";
  if (isUserImage) {
    if (!values.image_url.trim()) errors.image_url = "Podaj adres zdjęcia.";
    else if (!isHttpUrl(values.image_url.trim()))
      errors.image_url = "Adres musi zaczynać się od http:// lub https://.";
    if (values.thumb_url.trim() && !isHttpUrl(values.thumb_url.trim()))
      errors.thumb_url = "Adres musi zaczynać się od http:// lub https://.";
  }
  return errors;
}

/** Only the fields that changed, so PATCH leaves the rest untouched. */
function diff(image: Image, values: Values, isUserImage: boolean): ImagePatchInput {
  const patch: ImagePatchInput = {};
  const title = values.title.trim();
  if (title !== image.title) patch.title = title;
  const description = emptyToNull(values.description);
  if (description !== (image.description ?? null)) patch.description = description;
  const keywords = parseKeywords(values.keywords);
  if (keywords.join("\u0000") !== image.keywords.join("\u0000")) patch.keywords = keywords;
  const center = emptyToNull(values.center);
  if (center !== (image.center ?? null)) patch.center = center;
  const photographer = emptyToNull(values.photographer);
  if (photographer !== (image.photographer ?? null)) patch.photographer = photographer;
  if (values.date !== isoToDateInput(image.date_created)) patch.date_created = dateInputToIso(values.date);
  if (isUserImage) {
    const imageUrl = emptyToNull(values.image_url);
    if (imageUrl !== (image.image_url ?? null)) patch.image_url = imageUrl;
    const thumbUrl = emptyToNull(values.thumb_url);
    if (thumbUrl !== (image.thumb_url ?? null)) patch.thumb_url = thumbUrl;
  }
  return patch;
}

export interface ImageEditFormProps {
  image: Image;
  onDone: (result: { saved: boolean; image: Image }) => void;
  onCancel: () => void;
}

export default function ImageEditForm({ image, onDone, onCancel }: ImageEditFormProps) {
  const queryClient = useQueryClient();
  const isUserImage = image.source === "user";
  // The copy the inputs started from. PATCH sends only what the user changed
  // relative to it, so a prop refreshed meanwhile is never reverted.
  const [initial] = useState(image);
  const [values, setValues] = useState<Values>(() => initialValues(initial));
  const [errors, setErrors] = useState<Errors>({});

  const mutation = useMutation({
    mutationFn: (patch: ImagePatchInput) => patchImage(image.id, patch),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.image(updated.id), updated);
      markImageUpdated(updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.imageLists });
      void queryClient.invalidateQueries({ queryKey: queryKeys.collections });
      void queryClient.invalidateQueries({ queryKey: queryKeys.apodAll });
      onDone({ saved: true, image: updated });
    },
  });

  const set = (key: keyof Values) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [key]: event.target.value }));

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate(values, isUserImage);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    const patch = diff(initial, values, isUserImage);
    if (Object.keys(patch).length === 0) {
      onDone({ saved: false, image });
      return;
    }
    mutation.mutate(patch);
  }

  const pending = mutation.isPending;

  return (
    <form onSubmit={handleSubmit} noValidate aria-label="Edycja zdjęcia" className="space-y-5">
      {image.source !== "user" && (
        <p className="text-small text-mist">
          To zdjęcie pochodzi z NASA. Po zapisaniu zostanie oznaczone jako edytowane i ponowne pobranie z NASA nie
          nadpisze Twoich zmian.
        </p>
      )}
      <TextField
        label="Tytuł"
        required
        maxLength={300}
        value={values.title}
        onChange={set("title")}
        error={errors.title}
      />
      <TextAreaField label="Opis" rows={8} value={values.description} onChange={set("description")} />
      <TextField
        label="Słowa kluczowe"
        hint="Oddziel przecinkami."
        value={values.keywords}
        onChange={set("keywords")}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Ośrodek" hint="Np. JPL, GSFC." value={values.center} onChange={set("center")} />
        <TextField label="Autor zdjęcia" value={values.photographer} onChange={set("photographer")} />
      </div>
      <TextField label="Data wykonania" type="date" value={values.date} onChange={set("date")} className="sm:max-w-xs" />
      {isUserImage && (
        <>
          <TextField
            label="Adres URL zdjęcia"
            type="url"
            required
            inputMode="url"
            value={values.image_url}
            onChange={set("image_url")}
            error={errors.image_url}
          />
          <TextField
            label="Adres URL miniatury"
            type="url"
            inputMode="url"
            hint="Opcjonalnie. Bez miniatury siatka pokaże pełne zdjęcie."
            value={values.thumb_url}
            onChange={set("thumb_url")}
            error={errors.thumb_url}
          />
        </>
      )}

      <FormError message={mutation.isError ? errorMessage(mutation.error) : null} />

      <div className="flex flex-wrap gap-3 pt-1">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Zapisywanie…" : "Zapisz zmiany"}
        </button>
        <button type="button" className="btn btn-quiet" onClick={onCancel} disabled={pending}>
          Anuluj
        </button>
      </div>
    </form>
  );
}
