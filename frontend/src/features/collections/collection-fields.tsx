"use client";

import { Field, FormError, TextAreaField } from "@/components/ui/field";
import type { CollectionInput } from "@/lib/api";
import { cn } from "@/lib/cn";
import { errorMessage, fieldErrors } from "@/lib/errors";
import { emptyToNull } from "@/lib/form-values";
import styles from "./collections.module.css";

export interface CollectionValues {
  name: string;
  description: string;
}

export const NAME_REQUIRED = "Podaj nazwę kolekcji.";

export function toCollectionInput(values: CollectionValues): CollectionInput {
  return { name: values.name.trim(), description: emptyToNull(values.description) };
}

export interface CollectionFieldsProps {
  values: CollectionValues;
  onChange: (values: CollectionValues) => void;
  /** Checked before sending. */
  nameError: string | null;
  /** Answer of the server. */
  error: unknown;
  /** Writes the name as large as it will appear on the page. */
  large?: boolean;
}

/** Name and description, shared by the new-collection row and the edit dialog. */
export function CollectionFields({ values, onChange, nameError, error, large = false }: CollectionFieldsProps) {
  const fields = fieldErrors(error);
  return (
    <div className="space-y-5">
      <FormError message={error && Object.keys(fields).length === 0 ? errorMessage(error) : null} />
      <Field label={large ? "Nazwa nowej kolekcji" : "Nazwa"} required error={nameError ?? fields.name}>
        {(control) => (
          <input
            {...control}
            data-autofocus=""
            className={cn("input", large && styles.nameInput)}
            placeholder={large ? "np. Wulkany" : undefined}
            maxLength={120}
            autoComplete="off"
            value={values.name}
            onChange={(event) => onChange({ ...values, name: event.target.value })}
          />
        )}
      </Field>
      <TextAreaField
        label="Opis"
        hint="Po co ją zbierasz? Możesz dopisać później."
        rows={3}
        maxLength={5000}
        value={values.description}
        error={fields.description}
        onChange={(event) => onChange({ ...values, description: event.target.value })}
      />
    </div>
  );
}
