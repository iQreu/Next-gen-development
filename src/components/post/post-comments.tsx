"use client";

import Link from "next/link";
import { useState, type RefObject } from "react";
import type { Comment } from "@/lib/types";
import { getUser, me } from "@/lib/data";
import { Avatar } from "@/components/ui/avatar";

interface PostCommentsProps {
  comments: Comment[];
  /** Total number of comments on the post (may exceed the loaded ones). */
  total: number;
  inputRef: RefObject<HTMLInputElement | null>;
  onAdd: (text: string) => void;
  /** Number of comments visible before expanding. */
  previewCount?: number;
  postId: string;
}

function CommentItem({ comment, onReply }: { comment: Comment; onReply: (name: string) => void }) {
  const [liked, setLiked] = useState(false);
  const author = getUser(comment.authorHandle);
  const href = `/profil/${author.handle}`;
  return (
    <li className="flex gap-2.5">
      <Link href={href} className="mt-0.5 shrink-0 rounded-full" tabIndex={-1} aria-hidden>
        <Avatar name={author.name} hue={author.hue} size="sm" />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="w-fit max-w-full rounded-control bg-surface-2 px-3 py-2">
          <Link href={href} className="text-sm font-semibold hover:underline">
            {author.name}
          </Link>
          <p className="text-sm break-words">{comment.text}</p>
        </div>
        <div className="mt-1 flex items-center gap-3 pl-3 text-xs text-muted">
          <span>{comment.time}</span>
          <button
            type="button"
            aria-pressed={liked}
            onClick={() => setLiked((v) => !v)}
            className={`font-medium hover:underline ${liked ? "text-accent-text" : ""}`}
          >
            {liked ? "Lubisz to" : "Lubię to"}
          </button>
          <button
            type="button"
            onClick={() => onReply(author.name.split(" ")[0] ?? author.name)}
            className="font-medium hover:underline"
          >
            Odpowiedz
          </button>
        </div>
      </div>
    </li>
  );
}

/** Comment preview, "show all" toggle and a local comment composer. */
export function PostComments({
  comments,
  total,
  inputRef,
  onAdd,
  previewCount = 1,
  postId,
}: PostCommentsProps) {
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState("");
  const hidden = comments.length - previewCount;
  const visible = expanded || hidden <= 0 ? comments : comments.slice(-previewCount);

  function submit() {
    const text = draft.trim();
    if (!text) return;
    onAdd(text);
    setDraft("");
    setExpanded(true);
  }

  function reply(name: string) {
    setDraft((d) => (d.startsWith(`@${name}`) ? d : `@${name} ${d}`));
    inputRef.current?.focus();
  }

  return (
    <div className="space-y-3">
      {!expanded && hidden > 0 && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          aria-controls={`${postId}-comments`}
          className="text-sm font-medium text-muted hover:text-ink hover:underline"
        >
          Pokaż wszystkie komentarze ({total.toLocaleString("pl-PL")})
        </button>
      )}

      {visible.length > 0 && (
        <ul id={`${postId}-comments`} className="space-y-3" aria-label="Komentarze">
          {visible.map((comment, i) => (
            <CommentItem
              key={`${comment.authorHandle}-${comment.time}-${i}`}
              comment={comment}
              onReply={reply}
            />
          ))}
        </ul>
      )}

      <form
        className="flex items-center gap-2.5"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Avatar name={me.name} hue={me.hue} size="sm" />
        <label className="flex h-10 min-w-0 flex-1 items-center rounded-full border border-line bg-surface-2 px-4 focus-within:border-accent focus-within:ring-1 focus-within:ring-accent">
          <span className="sr-only">Napisz komentarz</span>
          <input
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            enterKeyHint="send"
            placeholder="Napisz komentarz"
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted"
          />
        </label>
        {draft.trim() && (
          <button
            type="submit"
            className="h-10 shrink-0 rounded-full bg-accent px-4 text-sm font-medium text-on-accent hover:opacity-90"
          >
            Opublikuj
          </button>
        )}
      </form>
    </div>
  );
}
