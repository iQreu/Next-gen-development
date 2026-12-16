"use client";

import type { QueryClient } from "@tanstack/react-query";
import { queryKeys, type CollectionDetail, type Image, type Page } from "./api";
import { getImageOverrides } from "./image-overrides";
import { findStreamedImage } from "./search-stream";

function updatedTime(image: Image): number {
  const time = Date.parse(image.updated_at);
  return Number.isNaN(time) ? 0 : time;
}

/**
 * Finds an image the app already holds (local edits, search stream, library
 * pages, collections, APOD) so the detail view can render instantly while it
 * refetches. Copies can be stale (the stream snapshot never sees edits), so the
 * most recently updated one wins, and images deleted in this session are never
 * returned.
 */
export function findCachedImage(queryClient: QueryClient, id: number): Image | undefined {
  const overrides = getImageOverrides();
  if (overrides.deleted.has(id)) return undefined;

  const candidates: (Image | undefined)[] = [overrides.updated.get(id), findStreamedImage(id)];
  for (const [, page] of queryClient.getQueriesData<Page<Image>>({ queryKey: queryKeys.imageLists })) {
    candidates.push(page?.items.find((image) => image.id === id));
  }
  for (const [, detail] of queryClient.getQueriesData<CollectionDetail>({ queryKey: queryKeys.collections })) {
    if (detail && "images" in detail) candidates.push(detail.images.find((image) => image.id === id));
  }
  const apod = queryClient.getQueryData<Image>(queryKeys.apod());
  if (apod?.id === id) candidates.push(apod);

  let newest: Image | undefined;
  for (const candidate of candidates) {
    if (candidate && (!newest || updatedTime(candidate) > updatedTime(newest))) newest = candidate;
  }
  return newest;
}
