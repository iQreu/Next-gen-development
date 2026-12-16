import type { Viewport } from "next";
import { Suspense, type ReactNode } from "react";
import { LightsTransition, ShellMode } from "@/components/shell/shell-mode";
import { ProjectionView, ProjectionViewFallback } from "@/features/projection/projection-view";

export const viewport: Viewport = { themeColor: "#16211e" };

/**
 * The projection lives in the layout, not in the page: going to the next photo
 * changes the slide in a projector that keeps running. The controls stay
 * mounted, keep their focus and do not take part in a view transition.
 */
export default function ImageLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <ShellMode light="off" />
      <LightsTransition>
        <Suspense fallback={<ProjectionViewFallback />}>
          <ProjectionView />
        </Suspense>
      </LightsTransition>
      {children}
    </>
  );
}
