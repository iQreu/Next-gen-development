"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  addCollectionItem,
  isNotFound,
  queryKeys,
  removeCollectionItem,
  type CollectionDetail,
  type Image,
} from "@/lib/api";
import { runEach } from "@/lib/batch";

/** Takes images out of a collection and puts them back. */
export function useTakeOut(collectionId: number) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const key = queryKeys.collection(collectionId);

  async function each(images: readonly Image[], work: (image: Image) => Promise<void>) {
    setBusy(true);
    const result = await runEach(images, work);
    setBusy(false);
    void queryClient.invalidateQueries({ queryKey: key });
    void queryClient.invalidateQueries({ queryKey: queryKeys.collectionList });
    return result;
  }

  return {
    busy,
    takeOut: (images: readonly Image[]) =>
      each(images, async (image) => {
        try {
          await removeCollectionItem(collectionId, image.id);
        } catch (error) {
          if (!isNotFound(error)) throw error; // already out
        }
        queryClient.setQueryData<CollectionDetail>(key, (old) => {
          if (!old) return old;
          const images = old.images.filter((item) => item.id !== image.id);
          return { ...old, images, image_count: images.length };
        });
      }),
    putBack: (images: readonly Image[]) =>
      each(images, async (image) => {
        queryClient.setQueryData(key, await addCollectionItem(collectionId, image.id));
      }),
  };
}
