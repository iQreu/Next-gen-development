"use client";

import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { ApodHeroSkeleton } from "@/components/apod-hero-skeleton";
import { SearchForm, SearchSuggestions } from "@/components/search-form";
import { SearchResults } from "@/components/search-results";
import { useSearchStream } from "@/lib/search-stream";

// The hero ships in its own chunk and renders only in the browser.
const ApodHero = dynamic(() => import("@/components/apod-hero"), {
  ssr: false,
  loading: () => <ApodHeroSkeleton />,
});

export function HomeView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const query = searchParams.get("q") ?? "";
  const { state, loadMore, retry } = useSearchStream(query);

  const search = (value: string) => {
    const q = value.trim();
    router.replace(q ? `/?q=${encodeURIComponent(q)}` : "/", { scroll: false });
  };

  return (
    <>
      <h1 className="sr-only">ScienceNet: odkrywaj zdjęcia z archiwów NASA</h1>
      <ApodHero />

      <div className="mt-20 border-t border-rule pt-12 sm:mt-24">
        <SearchForm query={query} onSearch={search} busy={state.status === "streaming"} />
        {query.trim() ? (
          <div className="mt-12">
            <SearchResults state={state} onLoadMore={loadMore} onRetry={retry} />
          </div>
        ) : (
          <SearchSuggestions onPick={search} />
        )}
      </div>
    </>
  );
}

export function HomeViewFallback() {
  return (
    <div aria-hidden="true">
      <ApodHeroSkeleton />
    </div>
  );
}
