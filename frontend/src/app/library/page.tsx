import type { Metadata } from "next";
import { Suspense } from "react";
import { LibraryView, LibraryViewFallback } from "@/features/library/library-view";

export const metadata: Metadata = { title: "Biblioteka" };

export default function LibraryPage() {
  return (
    <Suspense fallback={<LibraryViewFallback />}>
      <LibraryView />
    </Suspense>
  );
}
