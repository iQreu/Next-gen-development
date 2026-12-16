import type { Metadata } from "next";
import { Suspense } from "react";
import { CollectionsView, CollectionsViewFallback } from "@/features/collections/collections-view";

export const metadata: Metadata = { title: "Kolekcje" };

export default function CollectionsPage() {
  return (
    <Suspense fallback={<CollectionsViewFallback />}>
      <CollectionsView />
    </Suspense>
  );
}
