"use client";

import { SendHorizontal } from "lucide-react";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { quickEmoji, quickReplies } from "@/lib/messages-data";
import type { Sphere } from "@/lib/types";

const MAX_HEIGHT = 160;

function fit(el: HTMLTextAreaElement) {
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`;
}

interface ComposerProps {
  sphere: Sphere;
  recipient: string;
  onSend: (text: string) => void;
}

/**
 * Auto-growing message box. Enter sends, Shift+Enter adds a new line.
 * Work threads get quick reply chips, life threads an emoji bar.
 */
export function Composer({ sphere, recipient, onSend }: ComposerProps) {
  const [draft, setDraft] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const hintId = useId();
  const inputId = useId();
  const canSend = draft.trim().length > 0;

  function submit() {
    const text = draft.trim();
    if (!text) return;
    onSend(text);
    setDraft("");
    if (textareaRef.current) textareaRef.current.style.height = "";
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  function insertEmoji(emoji: string) {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? draft.length;
    const end = el?.selectionEnd ?? draft.length;
    const next = draft.slice(0, start) + emoji + draft.slice(end);
    setDraft(next);
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      const caret = start + emoji.length;
      el.setSelectionRange(caret, caret);
      fit(el);
    });
  }

  return (
    <div className="border-t border-line px-3 pt-2.5 pb-3 md:px-4">
      {sphere === "praca" ? (
        <div
          role="group"
          aria-label="Szybkie odpowiedzi"
          className="-mx-1 mb-2.5 flex gap-2 overflow-x-auto px-1 pb-0.5"
        >
          {quickReplies.map((reply) => (
            <button
              key={reply}
              type="button"
              onClick={() => onSend(reply)}
              className="h-8 shrink-0 rounded-full border border-line bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:border-work hover:bg-work-soft hover:text-work-text"
            >
              {reply}
            </button>
          ))}
        </div>
      ) : (
        <div role="group" aria-label="Dodaj emoji" className="mb-1.5 flex gap-0.5">
          {quickEmoji.map(({ emoji, label }) => (
            <button
              key={emoji}
              type="button"
              aria-label={`Dodaj emoji: ${label}`}
              onClick={() => insertEmoji(emoji)}
              className="inline-flex size-9 items-center justify-center rounded-full text-lg transition-transform hover:bg-life-soft active:scale-90"
            >
              <span aria-hidden>{emoji}</span>
            </button>
          ))}
        </div>
      )}

      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <label htmlFor={inputId} className="sr-only">
          Wiadomość do: {recipient}
        </label>
        <textarea
          ref={textareaRef}
          id={inputId}
          rows={1}
          value={draft}
          aria-describedby={hintId}
          onChange={(event) => {
            setDraft(event.target.value);
            fit(event.target);
          }}
          onKeyDown={onKeyDown}
          placeholder="Napisz wiadomość"
          className="max-h-40 min-h-10 flex-1 resize-none rounded-[1.25rem] border border-transparent bg-surface-2 px-4 py-2 text-[15px] leading-6 text-ink outline-none placeholder:text-muted focus:border-accent"
        />
        <span id={hintId} className="sr-only">
          Enter wysyła wiadomość, Shift i Enter dodaje nową linię.
        </span>
        <button
          type="submit"
          aria-label="Wyślij wiadomość"
          disabled={!canSend}
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <SendHorizontal className="size-[18px]" aria-hidden />
        </button>
      </form>
    </div>
  );
}
