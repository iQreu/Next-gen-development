import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Spectral } from "next/font/google";
import { Suspense } from "react";
import { SiteHeader } from "@/components/site-header";
import { NavigationTracker } from "@/lib/navigation";
import { Providers } from "./providers";
import "./globals.css";

const spectral = Spectral({
  variable: "--font-spectral",
  subsets: ["latin", "latin-ext"],
  weight: ["300", "400"],
  style: ["normal", "italic"],
  display: "swap",
});

const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  subsets: ["latin", "latin-ext"],
  display: "swap",
  // No metric overrides exist for this family; use a plain system fallback.
  adjustFontFallback: false,
  fallback: ["Segoe UI", "system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  title: {
    default: "ScienceNet: zdjęcia kosmosu z archiwów NASA",
    template: "%s | ScienceNet",
  },
  description:
    "Przeszukuj archiwum zdjęć NASA, oglądaj astronomiczne zdjęcie dnia i układaj własne kolekcje.",
};

export const viewport: Viewport = {
  themeColor: "#132a4e",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pl" className={`${spectral.variable} ${atkinson.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <Providers>
          <Suspense fallback={null}>
            <NavigationTracker />
          </Suspense>
          <SiteHeader />
          <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[80rem] flex-1 px-4 pb-24 pt-8 outline-none sm:px-6 sm:pt-10">
            {children}
          </main>
          <footer className="border-t border-rule">
            <div className="mx-auto flex max-w-[80rem] flex-wrap justify-between gap-x-8 gap-y-2 px-4 py-6 text-caption text-mist sm:px-6">
              <p>
                Dane i zdjęcia: NASA Image and Video Library oraz Astronomy Picture of the Day. ScienceNet
                jest niezależnym projektem i nie jest serwisem NASA.
              </p>
              <p>Wyniki wyszukiwań są zapisywane w lokalnej bazie danych.</p>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
