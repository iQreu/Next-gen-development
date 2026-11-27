"use client";

import Image from "next/image";
import Link from "next/link";
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Ellipsis,
  EyeOff,
  Globe,
  Handshake,
  Link2,
  MessageCircle,
  Repeat2,
  Send,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useId, useRef, useState } from "react";
import type { Audience, Comment, Post, ReactionKind } from "@/lib/types";
import { getUser, groups, ME, reactionLabels, users } from "@/lib/data";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { SphereTag } from "@/components/ui/sphere-tag";
import { EventBanner } from "./event-banner";
import { audienceLabel, count, relationLabel } from "./format";
import { PopoverMenu } from "./popover-menu";
import { PostComments } from "./post-comments";
import { ReactionButton } from "./reaction-button";
import { reactionCircleClass, reactionOrder, reactionStyle } from "./reactions";

const audienceIcon: Record<Audience, LucideIcon> = {
  publiczny: Globe,
  znajomi: Users,
  kontakty: Handshake,
};

const actionClass =
  "flex h-10 w-full min-w-0 items-center justify-center gap-2 rounded-control px-2 text-sm font-medium text-muted transition-colors hover:bg-surface-2 hover:text-ink";
/** Labels collapse to icons on the narrowest phones (names stay for screen readers). */
const actionLabelClass = "truncate max-[419px]:sr-only";

const contacts = users.filter((u) => u.relation === "kontakt" || u.relation === "oba");

interface PostCardProps {
  post: Post;
  /** How many loaded comments are visible before "Pokaż wszystkie komentarze". */
  commentPreview?: number;
}

/**
 * CONTRACT (shared by feed, profile and group pages):
 *   <PostCard post={post} />
 * The feed agent owns this file; extra props are optional.
 */
export function PostCard({ post, commentPreview = 1 }: PostCardProps) {
  const author = getUser(post.authorHandle);
  const group = post.groupSlug ? groups.find((g) => g.slug === post.groupSlug) : undefined;
  const isWork = post.sphere === "praca";
  const nameId = useId();
  const commentInput = useRef<HTMLInputElement>(null);
  const statusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [mine, setMine] = useState<ReactionKind | null>(null);
  const [shared, setShared] = useState(false);
  const [saved, setSaved] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [extraComments, setExtraComments] = useState<Comment[]>([]);
  const [status, setStatus] = useState<string | null>(null);

  function flash(message: string) {
    if (statusTimer.current) clearTimeout(statusTimer.current);
    setStatus(message);
    statusTimer.current = setTimeout(() => setStatus(null), 3200);
  }

  /* Reactions including the user's own one. */
  const counts: Partial<Record<ReactionKind, number>> = { ...post.reactions };
  if (mine) counts[mine] = (counts[mine] ?? 0) + 1;
  const totalReactions = reactionOrder.reduce((sum, kind) => sum + (counts[kind] ?? 0), 0);
  const topKinds = reactionOrder
    .filter((kind) => (counts[kind] ?? 0) > 0)
    .sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0))
    .slice(0, 3);

  const comments = [...post.comments, ...extraComments];
  const commentTotal = post.commentCount + extraComments.length;
  const shareTotal = post.shares + (shared ? 1 : 0);

  const AudienceIcon = audienceIcon[post.audience];
  const profileHref = `/profil/${author.handle}`;

  if (hidden) {
    return (
      <Panel as="article" aria-label="Ukryty post" className="flex flex-wrap items-center gap-3 p-4">
        <EyeOff className="size-5 shrink-0 text-muted" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-medium">Ukryto post</p>
          <p className="text-sm text-muted">Będziesz widzieć mniej podobnych treści.</p>
        </div>
        <Button size="sm" onClick={() => setHidden(false)}>
          Cofnij
        </Button>
      </Panel>
    );
  }

  return (
    <Panel as="article" id={`post-${post.id}`} aria-labelledby={nameId} className="scroll-mt-20">
      {/* Header */}
      <header className="flex items-start gap-3 px-4 pt-4">
        <Link href={profileHref} className="shrink-0 rounded-full" tabIndex={-1} aria-hidden>
          <Avatar name={author.name} hue={author.hue} online={author.online && author.handle !== ME} />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="leading-snug">
            <Link id={nameId} href={profileHref} className="font-semibold hover:underline">
              {author.name}
            </Link>
            {group && (
              <span className="text-muted">
                {" "}
                w grupie{" "}
                <Link
                  href={`/grupy/${group.slug}`}
                  className="font-medium text-ink hover:underline"
                >
                  {group.name}
                </Link>
              </span>
            )}
          </p>
          {isWork ? (
            <p className="truncate text-[13px] text-muted">{author.headline}</p>
          ) : (
            <p className="flex min-w-0 items-center gap-2 text-[13px] text-muted">
              <span className="truncate">
                {author.handle === ME ? "Twój post" : relationLabel(author)}
              </span>
              {author.handle !== ME && author.mutualFriends > 0 && (
                <>
                  <span aria-hidden className="h-3 w-px shrink-0 bg-line" />
                  <span className="truncate">
                    {count(
                      author.mutualFriends,
                      "wspólny znajomy",
                      "wspólni znajomi",
                      "wspólnych znajomych",
                    )}
                  </span>
                </>
              )}
            </p>
          )}
          <p className="mt-0.5 flex items-center gap-2 text-xs text-muted">
            <span>{post.time}</span>
            <span className="inline-flex items-center" title={`Widoczne dla: ${audienceLabel[post.audience]}`}>
              <AudienceIcon className="size-3.5" aria-hidden />
              <span className="sr-only">Widoczne dla: {audienceLabel[post.audience]}</span>
            </span>
          </p>
        </div>
        <div className="-mr-1.5 flex shrink-0 items-center gap-1">
          <SphereTag sphere={post.sphere} />
          <PopoverMenu
            label="Więcej opcji posta"
            items={[
              {
                id: "save",
                label: saved ? "Usuń z zapisanych" : "Zapisz post",
                hint: saved ? undefined : "Wrócisz do niego w zapisanych",
                icon: saved ? BookmarkCheck : Bookmark,
                onSelect: () => {
                  setSaved(!saved);
                  flash(saved ? "Usunięto z zapisanych" : "Zapisano post");
                },
              },
              {
                id: "hide",
                label: "Ukryj post",
                hint: "Zobaczysz mniej takich treści",
                icon: EyeOff,
                onSelect: () => setHidden(true),
              },
              {
                id: "copy",
                label: "Kopiuj link",
                icon: Link2,
                onSelect: () => {
                  const url = `${window.location.origin}/#post-${post.id}`;
                  navigator.clipboard
                    ?.writeText(url)
                    .then(
                      () => flash("Skopiowano link do posta"),
                      () => flash("Nie udało się skopiować linku"),
                    );
                },
              },
            ]}
            renderTrigger={(props) => (
              <button
                type="button"
                aria-label="Więcej"
                {...props}
                className="flex size-9 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-ink aria-expanded:bg-surface-2 aria-expanded:text-ink"
              >
                <Ellipsis className="size-5" aria-hidden />
              </button>
            )}
          />
        </div>
      </header>

      {/* Body */}
      <div className="space-y-3 px-4 pt-3">
        <p className="break-words whitespace-pre-line">{post.text}</p>
        {post.event && <EventBanner event={post.event} sphere={post.sphere} />}
        {post.image && (
          <Image
            src={`https://picsum.photos/seed/${post.image.seed}/1120/720`}
            alt={post.image.alt}
            width={1120}
            height={720}
            sizes="(min-width: 1280px) 600px, (min-width: 640px) 568px, 100vw"
            className="h-auto w-full rounded-control border border-line bg-surface-2 object-cover"
          />
        )}
      </div>

      {/* Reaction summary */}
      {(totalReactions > 0 || commentTotal > 0 || shareTotal > 0) && (
        <div className="flex items-center justify-between gap-3 px-4 pt-3 pb-2.5 text-[13px] text-muted">
          {totalReactions > 0 ? (
            <p className="flex min-w-0 items-center gap-1.5">
              <span className="flex shrink-0 -space-x-1">
                {topKinds.map((kind) => {
                  const Icon = reactionStyle[kind].icon;
                  return (
                    <span
                      key={kind}
                      title={reactionLabels[kind]}
                      className={`${reactionCircleClass(kind)} size-5 ring-2 ring-surface`}
                    >
                      <Icon className="size-3" aria-hidden />
                    </span>
                  );
                })}
              </span>
              <span className="sr-only">
                Reakcje: {topKinds.map((k) => reactionLabels[k]).join(", ")}.
              </span>
              <span className="truncate">
                {mine
                  ? totalReactions > 1
                    ? `Ty i ${count(totalReactions - 1, "inna osoba", "inne osoby", "innych osób")}`
                    : "Ty"
                  : totalReactions.toLocaleString("pl-PL")}
              </span>
            </p>
          ) : (
            <span />
          )}
          <p className="flex shrink-0 items-center gap-3">
            {commentTotal > 0 && (
              <button
                type="button"
                onClick={() => commentInput.current?.focus()}
                className="hover:text-ink hover:underline"
              >
                {count(commentTotal, "komentarz", "komentarze", "komentarzy")}
              </button>
            )}
            {shareTotal > 0 && (
              <span>{count(shareTotal, "udostępnienie", "udostępnienia", "udostępnień")}</span>
            )}
          </p>
        </div>
      )}

      {/* Actions */}
      <div
        role="group"
        aria-label="Akcje posta"
        className={`mx-4 flex gap-1 border-t border-line py-1 ${
          totalReactions > 0 || commentTotal > 0 || shareTotal > 0 ? "" : "mt-3"
        }`}
      >
        <ReactionButton
          value={mine}
          onChange={setMine}
          className={actionClass}
          labelClassName={actionLabelClass}
        />
        <div className="flex min-w-0 flex-1">
          <button
            type="button"
            onClick={() => commentInput.current?.focus()}
            className={actionClass}
          >
            <MessageCircle className="size-[18px] shrink-0" aria-hidden />
            <span className={actionLabelClass}>Komentuj</span>
          </button>
        </div>
        <div className="flex min-w-0 flex-1">
          <button
            type="button"
            aria-pressed={shared}
            onClick={() => {
              setShared(!shared);
              flash(shared ? "Cofnięto udostępnienie" : "Udostępniono na Twojej osi");
            }}
            className={`${actionClass} ${shared ? "text-accent-text" : ""}`}
          >
            <Repeat2 className="size-[18px] shrink-0" aria-hidden />
            <span className={actionLabelClass}>{shared ? "Udostępniono" : "Udostępnij"}</span>
          </button>
        </div>
        {isWork && (
          <PopoverMenu
            label="Wyślij post do kontaktu"
            heading="Wyślij w wiadomości do"
            side="top"
            className="flex min-w-0 flex-1"
            items={contacts.map((c) => ({
              id: c.handle,
              label: c.name,
              hint: c.headline,
              leading: <Avatar name={c.name} hue={c.hue} size="sm" online={c.online} />,
              onSelect: () => flash(`Wysłano w wiadomości do: ${c.name}`),
            }))}
            renderTrigger={(props) => (
              <button
                type="button"
                {...props}
                className={`${actionClass} aria-expanded:bg-surface-2 aria-expanded:text-ink`}
              >
                <Send className="size-[18px] shrink-0" aria-hidden />
                <span className={actionLabelClass}>Wyślij</span>
              </button>
            )}
          />
        )}
      </div>

      <div role="status" aria-live="polite">
        {status && (
          <p className="mx-4 mb-2 flex items-center gap-2 rounded-control bg-accent-soft px-3 py-2 text-sm text-accent-text">
            <Check className="size-4 shrink-0" aria-hidden />
            {status}
          </p>
        )}
      </div>

      {/* Comments */}
      <div className="mx-4 border-t border-line pt-3 pb-4">
        <PostComments
          postId={`post-${post.id}`}
          comments={comments}
          total={commentTotal}
          previewCount={commentPreview}
          inputRef={commentInput}
          onAdd={(text) =>
            setExtraComments((prev) => [...prev, { authorHandle: ME, text, time: "teraz" }])
          }
        />
      </div>
    </Panel>
  );
}
