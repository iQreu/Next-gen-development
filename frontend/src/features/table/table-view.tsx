"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ShellMode } from "@/components/shell/shell-mode";
import { useReturningSlide } from "@/lib/navigation";
import { HOME_TITLE } from "@/lib/site";
import { useDocumentTitle } from "@/lib/use-document-title";
import { StartIntro, StartScreen } from "./start/start-screen.tsx";
import startStyles from "./start/start.module.css";
import { Workspace } from "./workspace.tsx";

const FALLBACK_ID = "table-fallback";

export function TableView() {
  const router = useRouter();
  const asked = (useSearchParams().get("q") ?? "").trim();
  const here = usePathname() === "/";
  // Kept while another route is shown: the hidden table stays laid out, and the
  // projected slide has a place to come back to.
  const [query, setQuery] = useState(asked);
  if (here && asked !== query) setQuery(asked);

  const returning = useReturningSlide();
  useDocumentTitle(query ? `${query} | ScienceNet` : HOME_TITLE);

  const search = (value: string) => {
    const href = `/?q=${encodeURIComponent(value)}`;
    // Back leads from any search to the start screen, not through every word that was tried.
    if (query) router.replace(href, { scroll: false });
    else router.push(href, { scroll: false });
  };

  return (
    <>
      {/* First, so the views below already measure the full height in their own layout effects. */}
      <ShellMode view="fill" />
      {query ? (
        <Workspace query={query} onSearch={search} returning={returning} />
      ) : (
        <StartScreen onSearch={search} returning={returning} />
      )}
    </>
  );
}

/**
 * Sent by the server before the query is known: the search field already works
 * as a plain form. With ?q= in the address the script hides it before it is painted.
 */
export function TableViewFallback() {
  return (
    <div className={startStyles.start} id={FALLBACK_ID} aria-busy="true">
      <script
        // Inert on the client: React must not warn about a script it would never run.
        type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: `if(new URLSearchParams(location.search).get("q"))document.getElementById("${FALLBACK_ID}").style.visibility="hidden"`,
        }}
      />
      <StartIntro />
    </div>
  );
}
