"use client";

import { Briefcase, Check, Layers, Sun } from "lucide-react";
import { useState } from "react";
import type { Post, Sphere } from "@/lib/types";
import { useMode } from "@/components/mode";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { sphereLabel } from "@/components/ui/sphere-tag";
import { PostCard } from "@/components/post/post-card";
import { Composer } from "./composer";
import { StoriesRow } from "./stories-row";

/**
 * Center column: stories, composer and the post list.
 * Cards hidden by the mode stay mounted (display: none), so reactions and
 * comments survive switching between Praca / Wszystko / Życie.
 */
export function Feed({ initialPosts }: { initialPosts: Post[] }) {
  const { mode, setMode, shows } = useMode();
  const [posts, setPosts] = useState(initialPosts);
  const [published, setPublished] = useState<{ id: string; sphere: Sphere } | null>(null);

  const visibleCount = posts.filter((p) => shows(p.sphere)).length;
  const publishedHidden = published !== null && !shows(published.sphere);
  const ModeIcon = mode === "praca" ? Briefcase : Sun;

  function handlePublish(post: Post) {
    setPosts((prev) => [post, ...prev]);
    setPublished({ id: post.id, sphere: post.sphere });
  }

  return (
    <div className="min-w-0 space-y-4">
      <StoriesRow />
      <Composer onPublish={handlePublish} />

      <div role="status" aria-live="polite">
        {published && (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-control border border-line bg-surface px-4 py-2.5 text-sm">
            <Check className="size-4 shrink-0 text-accent-text" aria-hidden />
            <span className="min-w-0 flex-1">
              {publishedHidden
                ? `Opublikowano w sferze ${sphereLabel(published.sphere)}. Ten tryb go nie pokazuje.`
                : "Opublikowano post. Jest na górze Twojej osi."}
            </span>
            {publishedHidden ? (
              <Button size="sm" variant="ghost" onClick={() => setMode(published.sphere)}>
                Przejdź do sfery {sphereLabel(published.sphere)}
              </Button>
            ) : (
              <Button size="sm" variant="ghost" onClick={() => setPublished(null)}>
                Zamknij
              </Button>
            )}
          </p>
        )}
      </div>

      <section aria-labelledby="feed-title" className="space-y-4">
        <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
          <h2 id="feed-title" className="text-base font-semibold">
            {mode === "wszystko" ? "Najnowsze w Twojej sieci" : `Najnowsze ze sfery ${sphereLabel(mode)}`}
          </h2>
          {mode !== "wszystko" && (
            <Button size="sm" variant="ghost" onClick={() => setMode("wszystko")}>
              <Layers className="size-4" aria-hidden />
              Pokaż wszystko
            </Button>
          )}
        </div>

        {visibleCount === 0 && mode !== "wszystko" && (
          <Panel className="flex flex-col items-center px-6 py-10 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent-text">
              <ModeIcon className="size-6" aria-hidden />
            </span>
            <h3 className="mt-4 text-lg font-semibold">
              W sferze {sphereLabel(mode)} nie ma jeszcze postów
            </h3>
            <p className="mt-1 max-w-sm text-sm text-muted">
              Napisz pierwszy post powyżej albo przełącz tryb na Wszystko, żeby zobaczyć całą sieć.
            </p>
            <Button variant="primary" className="mt-5" onClick={() => setMode("wszystko")}>
              Pokaż wszystko
            </Button>
          </Panel>
        )}

        {posts.map((post) => (
          <div key={post.id} hidden={!shows(post.sphere)}>
            <PostCard post={post} />
          </div>
        ))}
      </section>
    </div>
  );
}
