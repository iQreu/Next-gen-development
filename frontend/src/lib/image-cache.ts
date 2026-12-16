"use client";

import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import { queryKeys, type CollectionDetail, type Image, type Page } from "./api";
import { getImageOverrides, markImageDeleted } from "./image-overrides";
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
  type ImageList = Page<Image> | InfiniteData<Page<Image>>;
  for (const [, list] of queryClient.getQueriesData<ImageList>({ queryKey: queryKeys.imageLists })) {
    if (!list) continue;
    for (const page of "pages" in list ? list.pages : [list]) {
      candidates.push(page.items.find((image) => image.id === id));
    }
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

/** Call for each image that was deleted on the server: it disappears from every view at once. */
export function forgetDeletedImage(queryClient: QueryClient, id: number) {
  markImageDeleted(id);
  queryClient.removeQueries({ queryKey: queryKeys.image(id), exact: true });
}

/** After an edit or a deletion: everything that lists images asks the server again. */
export function refreshImageLists(queryClient: QueryClient) {
  for (const queryKey of [queryKeys.imageLists, queryKeys.collections, queryKeys.apodAll]) {
    void queryClient.invalidateQueries({ queryKey });
  }
}
