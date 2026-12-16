"use client";

import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { ApiError, NetworkError } from "@/lib/api";
import type { SearchError } from "@/lib/search-stream";
import { englishFor } from "./results-text.ts";
import styles from "./table-message.module.css";

const EXAMPLES = ["saturn", "nebula", "apollo 11"];

export interface TableMessageProps {
  query: string;
  /** Null means the search worked and found nothing. */
  error: SearchError | null;
  onRetry: () => void;
  onSearch: (query: string) => void;
}

/** A table with no slides: what happened and what to do next. */
export function TableMessage({ query, error, onRetry, onSearch }: TableMessageProps) {
  const english = englishFor(query);
  return (
    <div className={styles.message}>
      {error ? (
        <ErrorState title="Nie udało się wyszukać zdjęć" error={toError(error)} onRetry={onRetry} />
      ) : (
        <EmptyState
          title={`Brak zdjęć dla „${query}”`}
          action={(english ? [english] : EXAMPLES).map((term) => (
            <Button key={term} icon="search" onClick={() => onSearch(term)}>
              {term}
            </Button>
          ))}
        >
          {english
            ? `NASA opisuje zdjęcia po angielsku. Spróbuj słowa „${english}”.`
            : "NASA opisuje zdjęcia po angielsku. Sprawdź pisownię albo użyj krótszego, ogólniejszego hasła."}
        </EmptyState>
      )}
    </div>
  );
}

function toError({ kind, message, status }: SearchError): Error {
  return kind === "network" ? new NetworkError(message) : new ApiError(status ?? 0, message);
}
