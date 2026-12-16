import type { Metadata } from "next";
import { Suspense } from "react";
import { CollectionDetailView, CollectionDetailViewFallback } from "@/features/collections/collection-detail-view";

export const metadata: Metadata = { title: "Kolekcja" };

// The view reads the id with useParams, so it sits behind a Suspense boundary.
export default function CollectionPage() {
  return (
    <Suspense fallback={<CollectionDetailViewFallback />}>
      <CollectionDetailView />
    </Suspense>
  );
}
