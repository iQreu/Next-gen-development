"use client";

import { Lock, MessageSquarePlus } from "lucide-react";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import type { Group, Post } from "@/lib/types";
import { me, ME } from "@/lib/data";
import { PostCard } from "@/components/post/post-card";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { JoinButton } from "./join-button";
import { useMembership } from "./membership";

/**
 * Main column of a group page.
 * Members get a composer; public groups can be read before joining;
 * private groups show a locked state to non-members instead of `children` (server-rendered posts).
 */
export function GroupFeed({
  group,
  adminName,
  postCount,
  children,
}: {
  group: Group;
  adminName?: string;
  postCount: number;
  children: ReactNode;
}) {
  const { statusOf } = useMembership();
  const status = statusOf(group);
  const joined = status === "joined";
  const [localPosts, setLocalPosts] = useState<Post[]>([]);
  const [announcement, setAnnouncement] = useState("");

  if (group.privacy === "prywatna" && !joined) {
    return (
      <Panel className="flex flex-col items-center gap-3 px-6 py-12 text-center">
        <span className="inline-flex size-12 items-center justify-center rounded-full bg-surface-2">
          <Lock className="size-5 text-muted" aria-hidden />
        </span>
        <h2 className="text-lg font-semibold">To jest grupa prywatna</h2>
        <p className="max-w-md text-muted">
          Posty, wydarzenia i rozmowy widzą tylko członkowie.{" "}
          {status === "requested"
            ? `Twoja prośba czeka na decyzję${adminName ? ` osoby prowadzącej grupę: ${adminName}` : ""}. Zwykle trwa to do jednego dnia.`
            : `Wyślij prośbę o dołączenie${adminName ? `, a ${adminName} ją rozpatrzy` : ""}. Zwykle trwa to do jednego dnia.`}
        </p>
        <JoinButton group={group} size="md" onAnnounce={setAnnouncement} className="mt-1" />
        <p role="status" className="sr-only">
          {announcement}
        </p>
      </Panel>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {joined ? (
        <GroupComposer
          group={group}
          onPublish={(post) => {
            setLocalPosts((current) => [post, ...current]);
            setAnnouncement("Opublikowano post w grupie");
          }}
        />
      ) : (
        <Panel className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted">
            Czytasz grupę jako gość. Dołącz, żeby pisać posty i komentować.
          </p>
          <JoinButton group={group} onAnnounce={setAnnouncement} />
        </Panel>
      )}

      <h2 className="sr-only">Posty w grupie</h2>
      {localPosts.map((post) => (
        <PostCard key={post.id} post={post} />
      ))}
      {children}

      {postCount === 0 && localPosts.length === 0 && (
        <Panel className="flex flex-col items-center gap-2 px-6 py-10 text-center">
          <MessageSquarePlus className="size-7 text-muted" aria-hidden />
          <p className="max-w-sm text-muted">
            Nie ma tu jeszcze postów.{" "}
            {joined ? "Zacznij rozmowę, przedstaw się albo zapytaj o coś." : "Dołącz i napisz pierwszy post."}
          </p>
        </Panel>
      )}

      <p role="status" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

function GroupComposer({ group, onPublish }: { group: Group; onPublish: (post: Post) => void }) {
  const [text, setText] = useState("");
  const id = useId();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = text.trim();
    if (!value) return;
    onPublish({
      id: `local-${Date.now().toString(36)}`,
      authorHandle: ME,
      groupSlug: group.slug,
      sphere: group.sphere,
      audience: group.privacy === "prywatna" ? "znajomi" : "publiczny",
      time: "teraz",
      text: value,
      reactions: {},
      comments: [],
      commentCount: 0,
      shares: 0,
    });
    setText("");
  }

  return (
    <Panel as="form" onSubmit={submit} className="flex gap-3 p-4">
      <Avatar name={me.name} hue={me.hue} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <label htmlFor={id} className="sr-only">
          Napisz coś w grupie {group.name}
        </label>
        <textarea
          id={id}
          rows={2}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Napisz coś w grupie"
          className="min-h-11 w-full resize-y rounded-control border border-line bg-surface-2 px-3 py-2.5 text-sm outline-none placeholder:text-muted focus:ring-2 focus:ring-accent"
        />
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted">
            {group.privacy === "prywatna" ? "Widzą tylko członkowie grupy" : "Widzi każdy, kto odwiedzi grupę"}
          </p>
          <Button type="submit" variant="primary" size="sm" disabled={!text.trim()}>
            Opublikuj
          </Button>
        </div>
      </div>
    </Panel>
  );
}
