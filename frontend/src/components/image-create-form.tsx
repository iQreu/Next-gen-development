"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { createImage, queryKeys, type Image, type ImageCreateInput } from "@/lib/api";
import { isHttpUrl } from "@/lib/format";
import { errorMessage } from "./states";
import {
  FormError,
  TextAreaField,
  TextField,
  dateInputToIso,
  emptyToNull,
  parseKeywords,
} from "./form-fields";

interface Values {
  title: string;
  image_url: string;
  thumb_url: string;
  description: string;
  keywords: string;
  center: string;
  photographer: string;
  date: string;
}

type Errors = Partial<Record<keyof Values, string>>;

const EMPTY: Values = {
  title: "",
  image_url: "",
  thumb_url: "",
  description: "",
  keywords: "",
  center: "",
  photographer: "",
  date: "",
};

function validate(values: Values): Errors {
  const errors: Errors = {};
  const title = values.title.trim();
  if (!title) errors.title = "Podaj tytuł.";
  else if (title.length > 300) errors.title = "Tytuł może mieć najwyżej 300 znaków.";
  const imageUrl = values.image_url.trim();
  if (!imageUrl) errors.image_url = "Podaj adres zdjęcia.";
  else if (!isHttpUrl(imageUrl)) errors.image_url = "Adres musi zaczynać się od http:// lub https://.";
  const thumbUrl = values.thumb_url.trim();
  if (thumbUrl && !isHttpUrl(thumbUrl)) errors.thumb_url = "Adres musi zaczynać się od http:// lub https://.";
  return errors;
}

function toInput(values: Values): ImageCreateInput {
  return {
    title: values.title.trim(),
    image_url: values.image_url.trim(),
    thumb_url: emptyToNull(values.thumb_url),
    description: emptyToNull(values.description),
    keywords: parseKeywords(values.keywords),
    center: emptyToNull(values.center),
    photographer: emptyToNull(values.photographer),
    date_created: dateInputToIso(values.date),
  };
}

export interface ImageCreateFormProps {
  onCreated: (image: Image) => void;
  onCancel: () => void;
}

export default function ImageCreateForm({ onCreated, onCancel }: ImageCreateFormProps) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});

  const mutation = useMutation({
    mutationFn: createImage,
    onSuccess: (image) => {
      queryClient.setQueryData(queryKeys.image(image.id), image);
      void queryClient.invalidateQueries({ queryKey: queryKeys.imageLists });
      setValues(EMPTY);
      onCreated(image);
    },
  });

  const set = (key: keyof Values) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [key]: event.target.value }));

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    mutation.mutate(toInput(values));
  }

  const pending = mutation.isPending;

  return (
    <form onSubmit={handleSubmit} noValidate aria-label="Nowe zdjęcie" className="space-y-5">
      <TextField
        label="Tytuł"
        required
        maxLength={300}
        value={values.title}
        onChange={set("title")}
        error={errors.title}
        autoFocus
      />
      <TextField
        label="Adres URL zdjęcia"
        type="url"
        inputMode="url"
        required
        placeholder="https://…"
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
      <TextAreaField label="Opis" rows={4} value={values.description} onChange={set("description")} />
      <TextField label="Słowa kluczowe" hint="Oddziel przecinkami." value={values.keywords} onChange={set("keywords")} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Ośrodek" hint="Np. JPL, GSFC." value={values.center} onChange={set("center")} />
        <TextField label="Autor zdjęcia" value={values.photographer} onChange={set("photographer")} />
      </div>
      <TextField label="Data wykonania" type="date" value={values.date} onChange={set("date")} className="sm:max-w-xs" />

      <FormError message={mutation.isError ? errorMessage(mutation.error) : null} />

      <div className="flex flex-wrap gap-3 pt-1">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Dodawanie…" : "Dodaj zdjęcie"}
        </button>
        <button type="button" className="btn btn-quiet" onClick={onCancel} disabled={pending}>
          Anuluj
        </button>
      </div>
    </form>
  );
}
