"use client";

import { useState, type FormEvent } from "react";
import type { CollectionInput } from "@/lib/api";
import { FormError, TextAreaField, TextField, emptyToNull } from "./form-fields";

export interface CollectionFormProps {
  initial?: { name: string; description: string | null };
  submitLabel: string;
  pendingLabel: string;
  pending: boolean;
  error?: string | null;
  onSubmit: (input: CollectionInput) => void;
  onCancel?: () => void;
  autoFocus?: boolean;
}

export function CollectionForm({
  initial,
  submitLabel,
  pendingLabel,
  pending,
  error,
  onSubmit,
  onCancel,
  autoFocus = false,
}: CollectionFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [nameError, setNameError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return setNameError("Podaj nazwę kolekcji.");
    if (trimmed.length > 120) return setNameError("Nazwa może mieć najwyżej 120 znaków.");
    setNameError(null);
    onSubmit({ name: trimmed, description: emptyToNull(description) });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <TextField
        label="Nazwa"
        required
        maxLength={120}
        value={name}
        onChange={(event) => setName(event.target.value)}
        error={nameError}
        placeholder="np. Mgławice planetarne"
        autoFocus={autoFocus}
      />
      <TextAreaField
        label="Opis"
        hint="Opcjonalnie."
        rows={3}
        value={description}
        onChange={(event) => setDescription(event.target.value)}
      />
      <FormError message={error} />
      <div className="flex flex-wrap gap-3">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? pendingLabel : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn btn-quiet" onClick={onCancel} disabled={pending}>
            Anuluj
          </button>
        )}
      </div>
    </form>
  );
}
