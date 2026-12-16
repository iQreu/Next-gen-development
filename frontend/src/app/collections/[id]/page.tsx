import type { Metadata } from "next";
import { Suspense } from "react";
import { CollectionDetailSkeleton, CollectionDetailView } from "@/views/collection-detail-view";

export const metadata: Metadata = { title: "Kolekcja" };

export default function CollectionPage() {
  return (
    <Suspense fallback={<CollectionDetailSkeleton />}>
      <CollectionDetailView />
    </Suspense>
  );
}
