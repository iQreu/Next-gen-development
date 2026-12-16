"use client";

import { useId, useState, type Ref } from "react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import styles from "./search-field.module.css";

export interface SearchFieldProps {
  /** Current ?q= value. */
  query: string;
  /** Without it the form still works as a plain page request (before the script has loaded). */
  onSearch?: (query: string) => void;
  /** "hero" on the empty table, "dock" in the toolbar. */
  size: "hero" | "dock";
  /** Id of a text that explains the field. */
  describedBy?: string;
  formRef?: Ref<HTMLFormElement>;
  className?: string;
}

export function SearchField({ query, onSearch, size, describedBy, formRef, className }: SearchFieldProps) {
  const id = useId();
  const [draft, setDraft] = useState(query);
  // Follow the URL (suggestions, back, forward) without losing focus.
  const [synced, setSynced] = useState(query);
  if (query !== synced) {
    setSynced(query);
    setDraft(query);
  }

  return (
    <form
      ref={formRef}
      role="search"
      action="/"
      className={cn(styles.field, className)}
      data-size={size}
      onSubmit={(event) => {
        if (!onSearch) return;
        event.preventDefault();
        const value = draft.trim();
        if (!value) {
          event.currentTarget.querySelector("input")?.focus();
          return;
        }
        onSearch(value);
      }}
    >
      <label htmlFor={id} className="sr-only">
        Szukaj w archiwum zdjęć NASA
      </label>
      <Icon name="search" size={size === "hero" ? 24 : 20} className={styles.icon} />
      <input
        id={id}
        type="search"
        name="q"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        maxLength={200}
        placeholder={size === "hero" ? "np. saturn rings" : "Szukaj"}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="search"
        aria-describedby={describedBy}
      />
      {size === "hero" ? (
        <Button type="submit" variant="primary" size="lg">
          Szukaj
        </Button>
      ) : (
        draft !== query &&
        draft.trim() !== "" && (
          <Button type="submit" variant="primary" size="sm" className={styles.go}>
            Szukaj
          </Button>
        )
      )}
    </form>
  );
}
