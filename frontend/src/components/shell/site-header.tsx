"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { useLastSearchHref } from "@/lib/search-stream";
import { BackendStatus } from "./backend-status";
import { SiteMark } from "./site-mark";

const NAV = [
  { href: "/", label: "Szukaj", match: (path: string) => path === "/" },
  { href: "/library", label: "Biblioteka", match: (path: string) => path.startsWith("/library") },
  { href: "/collections", label: "Kolekcje", match: (path: string) => path.startsWith("/collections") },
] as const;

function NavLinks({ pathname }: { pathname: string | null }) {
  // "Szukaj" returns to the last search instead of clearing it.
  const searchHref = useLastSearchHref();
  return (
    <nav aria-label="Główna nawigacja">
      <ul className="site-nav">
        {NAV.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href === "/" ? searchHref : item.href}
              aria-current={pathname && item.match(pathname) ? "page" : undefined}
              data-text={item.label}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function ActiveNavLinks() {
  return <NavLinks pathname={usePathname()} />;
}

/** Stays mounted on every route; its colours follow the light. */
export function SiteHeader() {
  return (
    <header className="site-header">
      <a href="#main" className="skip-link">
        Przejdź do treści
      </a>
      <div className="site-header-bar">
        <Link href="/" className="site-brand" aria-label="ScienceNet, nowe wyszukiwanie">
          <SiteMark />
          <span>ScienceNet</span>
        </Link>
        {/* usePathname needs a boundary on dynamic routes; the fallback is the same nav. */}
        <Suspense fallback={<NavLinks pathname={null} />}>
          <ActiveNavLinks />
        </Suspense>
      </div>
      <BackendStatus />
    </header>
  );
}

/** Attribution, on every view: the lower rim of the light table. */
export function SiteNote() {
  return (
    <footer className="site-note">
      <p>Zdjęcia: NASA. ScienceNet to niezależny projekt, nie serwis NASA.</p>
    </footer>
  );
}
