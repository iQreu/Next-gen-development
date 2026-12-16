"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { useLastSearchHref } from "@/lib/search-stream";
import { cn } from "@/lib/cn";
import { SpectrumMark, SpectrumRule } from "./spectrum";
import { BackendStatus } from "./backend-status";

const NAV = [
  { href: "/", label: "Odkrywaj", match: (p: string) => p === "/" },
  { href: "/library", label: "Biblioteka", match: (p: string) => p.startsWith("/library") },
  { href: "/collections", label: "Kolekcje", match: (p: string) => p.startsWith("/collections") },
] as const;

function NavLinks({ pathname }: { pathname: string | null }) {
  // "Odkrywaj" returns to the last search instead of clearing it.
  const exploreHref = useLastSearchHref();
  return (
    <nav aria-label="Główna nawigacja">
      <ul className="flex items-center gap-1 sm:gap-2">
        {NAV.map((item) => {
          const active = pathname ? item.match(pathname) : false;
          return (
            <li key={item.href}>
              <Link
                href={item.href === "/" ? exploreHref : item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative block rounded px-3 py-2 text-small font-bold transition-colors",
                  active ? "text-paper" : "text-mist hover:text-paper",
                )}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-sodium transition-opacity",
                    active ? "opacity-100" : "opacity-0",
                  )}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function ActiveNavLinks() {
  const pathname = usePathname();
  return <NavLinks pathname={pathname} />;
}

export function SiteHeader() {
  return (
    <header className="z-30 bg-night/92 backdrop-blur-md sm:sticky sm:top-0">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded focus:bg-sodium focus:px-3 focus:py-2 focus:text-small focus:font-bold focus:text-night"
      >
        Przejdź do treści
      </a>
      <div className="mx-auto flex max-w-[80rem] flex-wrap items-center justify-between gap-x-8 gap-y-1 px-4 py-2.5 sm:px-6">
        <Link href="/" className="flex items-center gap-3 rounded py-1" aria-label="ScienceNet, strona główna">
          <SpectrumMark />
          <span className="font-display text-h3 font-normal tracking-[-0.01em]">ScienceNet</span>
        </Link>
        {/* usePathname needs a Suspense boundary for prerendering; the fallback is the same nav. */}
        <Suspense fallback={<NavLinks pathname={null} />}>
          <ActiveNavLinks />
        </Suspense>
      </div>
      <SpectrumRule />
      <BackendStatus />
    </header>
  );
}
