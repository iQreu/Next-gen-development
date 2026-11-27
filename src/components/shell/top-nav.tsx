import Link from "next/link";
import { Search } from "lucide-react";
import { Suspense } from "react";
import { me } from "@/lib/data";
import { ModeSwitch } from "@/components/mode";
import { Avatar } from "@/components/ui/avatar";
import { Logo } from "@/components/ui/logo";
import { NavLinks, TabBar } from "./nav-links";

function SearchField({ className = "" }: { className?: string }) {
  return (
    <form role="search" className={className}>
      <label className="flex h-10 items-center gap-2 rounded-full bg-surface-2 px-3.5 text-muted focus-within:ring-2 focus-within:ring-accent">
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="sr-only">Szukaj</span>
        <input
          name="q"
          type="search"
          placeholder="Szukaj ludzi, ofert, grup"
          className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-muted"
        />
      </label>
    </form>
  );
}

export function TopNav() {
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1240px] items-center gap-3 px-4">
          <Logo />
          <SearchField className="hidden w-full max-w-[260px] md:block" />

          <div className="ml-auto flex items-center gap-3">
            <div className="lg:hidden">
              <ModeSwitch compact />
            </div>
            <div className="hidden lg:block">
              <ModeSwitch />
            </div>
            <nav aria-label="Główna nawigacja" className="hidden md:block">
              <Suspense fallback={<div className="h-14 w-[300px]" />}>
                <NavLinks />
              </Suspense>
            </nav>
            <Link
              href={`/profil/${me.handle}`}
              aria-label="Twój profil"
              className="hidden rounded-full md:block"
            >
              <Avatar name={me.name} hue={me.hue} size="sm" />
            </Link>
          </div>
        </div>
      </header>

      <nav
        aria-label="Nawigacja mobilna"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <Suspense fallback={<div className="h-14" />}>
          <TabBar />
        </Suspense>
      </nav>
    </>
  );
}
