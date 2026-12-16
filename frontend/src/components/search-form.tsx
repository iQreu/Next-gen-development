"use client";

import { useId, useState } from "react";

export interface SearchFormProps {
  /** Current ?q= value. */
  query: string;
  onSearch: (query: string) => void;
  busy?: boolean;
}

export function SearchForm({ query, onSearch, busy = false }: SearchFormProps) {
  const inputId = useId();
  const hintId = useId();
  const [draft, setDraft] = useState(query);
  // Follow external URL changes (back/forward, suggestion clicks) without remounting the input.
  const [syncedQuery, setSyncedQuery] = useState(query);
  if (query !== syncedQuery) {
    setSyncedQuery(query);
    setDraft(query);
  }

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(draft);
      }}
    >
      <label htmlFor={inputId} className="block font-display text-h1 font-light tracking-[-0.01em] sm:text-display">
        Przeszukaj archiwum zdjęć NASA
      </label>
      <p id={hintId} className="mt-3 max-w-[60ch] text-mist">
        Archiwum jest opisane po angielsku, więc angielskie hasła dają najwięcej trafień. Pierwsze zapytanie trafia
        do NASA, każde kolejne o to samo jest obsługiwane z bazy danych.
      </p>
      <div className="mt-6 flex max-w-3xl gap-3">
        <input
          id={inputId}
          type="search"
          name="q"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={200}
          placeholder="np. pluto, crab nebula, apollo 11"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          aria-describedby={hintId}
          className="field py-3 text-lead"
        />
        <button type="submit" className="btn btn-primary px-6 text-body" disabled={busy && draft.trim() === query.trim()}>
          Szukaj
        </button>
      </div>
    </form>
  );
}

const SUGGESTIONS = [
  "pluto",
  "crab nebula",
  "apollo 11",
  "hubble deep field",
  "mars rover",
  "saturn rings",
  "aurora",
  "solar flare",
] as const;

export function SearchSuggestions({ onPick }: { onPick: (query: string) => void }) {
  return (
    <div className="mt-8">
      <h2 className="text-small font-bold text-mist">Na początek spróbuj:</h2>
      <ul className="mt-3 flex max-w-3xl flex-wrap gap-2">
        {SUGGESTIONS.map((term) => (
          <li key={term}>
            <button
              type="button"
              onClick={() => onPick(term)}
              className="rounded-full border border-edge px-3.5 py-1.5 text-small text-paper transition-colors hover:border-sodium hover:text-sodium"
            >
              {term}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
