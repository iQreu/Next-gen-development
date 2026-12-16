"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormError, TextAreaField, TextField } from "@/components/ui/field";
import { SlideMount } from "@/components/ui/slide-mount";
import { createImage, queryKeys, type Image, type ImageCreateInput } from "@/lib/api";
import { errorMessage, fieldErrors } from "@/lib/errors";
import { dateInputToIso, emptyToNull, parseKeywords } from "@/lib/form-values";
import { isHttpUrl } from "@/lib/format";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import styles from "./library.module.css";

interface Values {
  title: string;
  image_url: string;
  thumb_url: string;
  description: string;
  keywords: string;
  center: string;
  photographer: string;
  date_created: string;
}
type Errors = Partial<Record<keyof Values, string>>;

/** In the order of the form: the first field with an error gets the focus. */
const EMPTY: Values = {
  image_url: "",
  title: "",
  date_created: "",
  center: "",
  photographer: "",
  description: "",
  keywords: "",
  thumb_url: "",
};

/** Limits of the API (SPEC, section 4 and the backend schemas). */
const LIMITS = { title: 300, image_url: 2000, thumb_url: 2000, description: 50_000, center: 100, photographer: 300 };

const URL_HINT = "Adres musi zaczynać się od http:// lub https://.";

function validate(values: Values): Errors {
  const errors: Errors = {};
  if (!values.title.trim()) errors.title = "Podaj tytuł.";
  const imageUrl = values.image_url.trim();
  if (!imageUrl) errors.image_url = "Podaj adres zdjęcia.";
  else if (!isHttpUrl(imageUrl)) errors.image_url = URL_HINT;
  const thumbUrl = values.thumb_url.trim();
  if (thumbUrl && !isHttpUrl(thumbUrl)) errors.thumb_url = URL_HINT;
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
    date_created: dateInputToIso(values.date_created),
  };
}

export interface AddImageSheetProps {
  open: boolean;
  onClose: () => void;
  onCreated: (image: Image) => void;
}

/** Side sheet that mounts a new slide while its form is being filled in. Load it lazily. */
export default function AddImageSheet({ open, onClose, onCreated }: AddImageSheetProps) {
  const queryClient = useQueryClient();
  const formId = useId();
  const form = useRef<HTMLFormElement>(null);
  // Outside the dialog's children, so closing the sheet by accident does not lose the draft.
  const [values, setValues] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});

  const mutation = useMutation({
    mutationFn: createImage,
    onSuccess: (image) => {
      queryClient.setQueryData(queryKeys.image(image.id), image);
      void queryClient.invalidateQueries({ queryKey: queryKeys.imageLists });
      setValues(EMPTY);
      setErrors({});
      onCreated(image);
    },
    onError: (error) => showErrors(fieldErrors(error)),
  });
  const unplaced = mutation.isError && Object.keys(fieldErrors(mutation.error)).length === 0;

  function showErrors(next: Errors) {
    setErrors(next);
    const first = (Object.keys(EMPTY) as (keyof Values)[]).find((name) => next[name]);
    if (first) (form.current?.elements.namedItem(first) as HTMLElement | null)?.focus();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    const problems = validate(values);
    showErrors(problems);
    if (Object.keys(problems).length === 0) mutation.mutate(toInput(values));
  }

  const bind = (name: keyof Values) => ({
    name,
    value: values[name],
    error: errors[name],
    maxLength: name in LIMITS ? LIMITS[name as keyof typeof LIMITS] : undefined,
    onChange: (event: { target: { value: string } }) => {
      const { value } = event.target;
      setValues((current) => ({ ...current, [name]: value }));
      // The complaint goes away once the field is being corrected.
      if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }));
    },
  });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      variant="sheet"
      size="lg"
      busy={mutation.isPending}
      title="Dodaj zdjęcie"
      description="Trafi do biblioteki obok zdjęć z NASA. Potrzebny jest publiczny adres pliku JPG lub PNG."
      footer={
        <>
          <Button onClick={onClose} disabled={mutation.isPending}>
            Anuluj
          </Button>
          <Button type="submit" form={formId} variant="primary" pending={mutation.isPending && "Dodawanie…"}>
            Dodaj zdjęcie
          </Button>
        </>
      }
    >
      <div className={styles.compose}>
        <Preview values={values} />
        <form ref={form} id={formId} onSubmit={handleSubmit} noValidate className="space-y-5">
          <FormError message={unplaced ? errorMessage(mutation.error) : null} />
          <TextField label="Adres zdjęcia" type="url" inputMode="url" required placeholder="https://" autoComplete="off" data-autofocus="" {...bind("image_url")} />
          <TextField label="Tytuł" required autoComplete="off" {...bind("title")} />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField label="Data wykonania" type="date" {...bind("date_created")} />
            <TextField label="Ośrodek" placeholder="np. JPL" autoComplete="off" {...bind("center")} />
          </div>
          <TextField label="Autor" autoComplete="off" {...bind("photographer")} />
          <TextAreaField label="Opis" rows={4} {...bind("description")} />
          <TextField label="Słowa kluczowe" hint="Oddziel je przecinkami." autoComplete="off" {...bind("keywords")} />
          <TextField
            label="Adres miniatury"
            hint="Bez niej na slajdzie pokażemy pełne zdjęcie."
            type="url"
            inputMode="url"
            autoComplete="off"
            {...bind("thumb_url")}
          />
        </form>
      </div>
    </Dialog>
  );
}

function Preview({ values }: { values: Values }) {
  // Wait for a pause in typing: every prefix of an address is an address.
  const address = useDebouncedValue(values.thumb_url.trim() || values.image_url.trim(), 500);
  return (
    <div className={styles.preview}>
      <div>
        <SlideMount
          image={{
            id: 0,
            title: values.title.trim() || "Tytuł zdjęcia",
            date_created: dateInputToIso(values.date_created),
            center: values.center.trim() || null,
            source: "user",
            thumb_src: isHttpUrl(address) ? address : null,
          }}
          print="full"
          morph={false}
        />
      </div>
    </div>
  );
}
