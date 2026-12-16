import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { Suspense } from "react";
import { ShellModeScript } from "@/components/shell/shell-mode";
import { SiteHeader, SiteNote } from "@/components/shell/site-header";
import { NavigationTracker } from "@/lib/navigation";
import { HOME_TITLE } from "@/lib/site";
import { Providers } from "./providers";
import "./globals.css";

// Variable in both weight and width: the width axis does the job of a second family.
const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin", "latin-ext"],
  axes: ["wdth"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: HOME_TITLE,
    template: "%s | ScienceNet",
  },
  description:
    "Przeszukuj archiwum zdjęć NASA, rozkładaj je jak slajdy na podświetlanym stole i zbieraj najlepsze w kolekcje.",
};

export const viewport: Viewport = {
  themeColor: "#e3ece7",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: ShellModeScript sets data-light and data-view before hydration.
    // The explicit name keeps React from skipping the page itself in a view
    // transition; without it the room would go dark at once instead of fading.
    <html
      lang="pl"
      className={archivo.variable}
      style={{ viewTransitionName: "root" }}
      suppressHydrationWarning
    >
      <body>
        <ShellModeScript />
        <Providers>
          <Suspense fallback={null}>
            <NavigationTracker />
          </Suspense>
          <SiteHeader />
          <main id="main" tabIndex={-1}>
            {children}
          </main>
          <SiteNote />
        </Providers>
      </body>
    </html>
  );
}
