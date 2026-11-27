"use client";

import { Pin } from "lucide-react";
import type { Post } from "@/lib/types";
import { useMode } from "@/components/mode";
import { PostCard } from "@/components/post/post-card";
import { ButtonLink } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { HiddenByMode } from "./hidden-by-mode";

export function PostsTab({
  posts,
  featuredId,
  firstName,
  gender,
  isMe,
}: {
  posts: Post[];
  featuredId?: string;
  firstName: string;
  gender: "f" | "m";
  isMe: boolean;
}) {
  const { shows } = useMode();
  const visible = posts.filter((p) => shows(p.sphere));
  const hiddenCount = posts.length - visible.length;

  return (
    <div className="mx-auto max-w-[680px]">
      <h2 className="sr-only">Posty</h2>
      <HiddenByMode count={hiddenCount} forms={["post", "posty", "postów"]} />

      {posts.length === 0 && (
        <Panel className="p-6 text-center">
          <p className="font-medium">
            {isMe
              ? "Nie masz jeszcze żadnych postów."
              : `${firstName} nie ${gender === "f" ? "opublikowała" : "opublikował"} jeszcze żadnych postów.`}
          </p>
          {isMe && (
            <>
              <p className="mt-1 text-sm text-muted">Zacznij od krótkiej aktualizacji: nad czym teraz pracujesz albo co Cię ostatnio ucieszyło.</p>
              <ButtonLink href="/" variant="primary" className="mt-4">
                Napisz pierwszy post
              </ButtonLink>
            </>
          )}
        </Panel>
      )}

      {posts.length > 0 && visible.length === 0 && (
        <Panel className="p-6 text-center">
          <p className="font-medium">W tym trybie nie ma tu postów.</p>
        </Panel>
      )}

      <ul className="space-y-4">
        {visible.map((post) => (
          <li key={post.id}>
            {post.id === featuredId && (
              <p className="mb-2 flex items-center gap-2 px-1 text-sm font-medium text-muted">
                <Pin className="size-4" aria-hidden />
                Przypięty post
              </p>
            )}
            <PostCard post={post} />
          </li>
        ))}
      </ul>
    </div>
  );
}
