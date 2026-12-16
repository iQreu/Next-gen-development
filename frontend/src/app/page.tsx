import { Suspense } from "react";
import { HomeView, HomeViewFallback } from "@/views/home-view";

// The view reads ?q= with useSearchParams, so it sits behind a Suspense boundary.
export default function HomePage() {
  return (
    <Suspense fallback={<HomeViewFallback />}>
      <HomeView />
    </Suspense>
  );
}
