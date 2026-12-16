"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useId, useState } from "react";
import { getApod, mediaUrl, queryKeys } from "@/lib/api";
import { formatDate, isHttpUrl, plainText } from "@/lib/format";
import { ApodHeroSkeleton } from "./apod-hero-skeleton";
import { LazyImage } from "./lazy-image";
import { ErrorState } from "./states";

/** Astronomy Picture of the Day. Loaded lazily (next/dynamic) from the home view. */
export default function ApodHero() {
  const titleId = useId();
  const descriptionId = useId();
  const [expanded, setExpanded] = useState(false);
  const apod = useQuery({
    queryKey: queryKeys.apod(),
    queryFn: ({ signal }) => getApod(undefined, signal),
    staleTime: 10 * 60_000,
  });

  if (apod.isPending) return <ApodHeroSkeleton />;

  if (apod.isError) {
    return (
      <ErrorState
        error={apod.error}
        title="Zdjęcie dnia jest chwilowo niedostępne"
        onRetry={() => void apod.refetch()}
        compact
      />
    );
  }

  const image = apod.data;
  const date = formatDate(image.date_created) ?? image.nasa_id?.replace(/^apod-/, "") ?? null;
  const description = plainText(image.description);
  const isVideo = image.media_type === "video";
  const videoUrl = isVideo && image.image_url && isHttpUrl(image.image_url) ? image.image_url : null;

  return (
    <section aria-labelledby={titleId} className="grid items-end gap-8 lg:grid-cols-12 lg:gap-12">
      <figure className="lg:col-span-7">
        <div className="relative">
          <LazyImage
            src={mediaUrl(image.thumb_src)}
            fallbackSrc={mediaUrl(image.full_src)}
            alt={image.title}
            fit="contain"
            priority
            retryable
            className="aspect-[4/3] rounded-[2px]"
          />
          {isVideo && (
            <span className="absolute left-3 top-3 rounded-full bg-night/85 px-2.5 py-1 text-caption font-bold">
              Kadr z nagrania wideo
            </span>
          )}
        </div>
        {image.photographer && (
          <figcaption className="mt-2 text-caption text-mist">Autor: {image.photographer}</figcaption>
        )}
      </figure>

      <div className="lg:col-span-5 lg:pb-1">
        <p className="text-small text-mist">
          Astronomiczne zdjęcie dnia{date ? <>, {date}</> : null}
        </p>
        <h2
          id={titleId}
          className="mt-3 text-balance font-display text-h1 font-light tracking-[-0.015em] sm:text-display xl:text-hero"
        >
          {image.title}
        </h2>
        {description && (
          <>
            <p
              id={descriptionId}
              className={`mt-5 max-w-[62ch] whitespace-pre-line text-mist ${expanded ? "" : "line-clamp-5"}`}
            >
              {description}
            </p>
            {description.length > 320 && (
              <button
                type="button"
                className="mt-2 text-small font-bold text-sodium underline-offset-2 hover:underline"
                aria-expanded={expanded}
                aria-controls={descriptionId}
                onClick={() => setExpanded((value) => !value)}
              >
                {expanded ? "Zwiń opis" : "Rozwiń opis"}
              </button>
            )}
          </>
        )}
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href={`/image/${image.id}`} className="btn btn-primary">
            Zobacz szczegóły
          </Link>
          {videoUrl && (
            <a href={videoUrl} target="_blank" rel="noopener noreferrer" className="btn btn-quiet">
              Obejrzyj wideo (nowa karta)
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
