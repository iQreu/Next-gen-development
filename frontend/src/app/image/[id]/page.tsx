import type { Metadata } from "next";
import { Suspense } from "react";
import { ImageDetailSkeleton, ImageDetailView } from "@/views/image-detail-view";

export const metadata: Metadata = { title: "Zdjęcie" };

export default function ImagePage() {
  return (
    <Suspense fallback={<ImageDetailSkeleton />}>
      <ImageDetailView />
    </Suspense>
  );
}
