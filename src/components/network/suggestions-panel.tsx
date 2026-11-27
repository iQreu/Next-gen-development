"use client";

import Link from "next/link";
import { Check, Heart, UserPlus, Users, X } from "lucide-react";
import type { CSSProperties } from "react";
import type { Sphere } from "@/lib/types";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { SphereTag } from "@/components/ui/sphere-tag";
import type { Suggestion } from "./network-data";

export const SUGGESTION_RESTORE_ID = "suggestion-restore";

export function suggestionActionId(handle: string) {
  return `suggestion-action-${handle}`;
}

const sectionTitle: Record<Sphere, string> = {
  praca: "Do kontaktów zawodowych",
  zycie: "Do grona znajomych",
};

const sectionHint: Record<Sphere, string> = {
  praca: "Osoby z Twojej branży i znajomi, z którymi nie łączy Cię jeszcze praca.",
  zycie: "Kontakty zawodowe, z którymi macie wspólnych znajomych.",
};

export function SuggestionsPanel({
  sections,
  sent,
  lastDismissed,
  onSend,
  onCancel,
  onDismiss,
  onRestore,
}: {
  /** One section per visible sphere; two sections in "wszystko" mode. */
  sections: { sphere: Sphere; items: Suggestion[] }[];
  sent: Record<string, boolean>;
  lastDismissed: Suggestion | null;
  onSend: (s: Suggestion) => void;
  onCancel: (s: Suggestion) => void;
  onDismiss: (s: Suggestion) => void;
  onRestore: () => void;
}) {
  const labelled = sections.length > 1;

  return (
    <Panel aria-labelledby="suggestions-title">
      <PanelHeader title={<span id="suggestions-title">Osoby, które możesz znać</span>} />

      <div className="flex flex-col gap-6 px-4 pb-4">
        {sections.map(({ sphere, items }) => (
          <section key={sphere} aria-labelledby={labelled ? `suggestions-${sphere}` : undefined}>
            {labelled ? (
              <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h3 id={`suggestions-${sphere}`} className="text-[15px] font-semibold">
                  {sectionTitle[sphere]}
                </h3>
                <p className="text-[13px] text-muted">{sectionHint[sphere]}</p>
              </div>
            ) : (
              <p className="mb-3 text-[13px] text-muted">{sectionHint[sphere]}</p>
            )}

            {items.length > 0 ? (
              <ul className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 md:grid-cols-3">
                {items.map((s) => (
                  <li key={s.user.handle}>
                    <SuggestionTile
                      suggestion={s}
                      headingLevel={labelled ? "h4" : "h3"}
                      sent={Boolean(sent[s.user.handle])}
                      onSend={onSend}
                      onCancel={onCancel}
                      onDismiss={onDismiss}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-control border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
                Na razie nie mamy tu więcej propozycji. Dołącz do grup, żeby poznać nowe osoby.{" "}
                <Link href="/grupy" className="font-medium text-accent-text underline underline-offset-2">
                  Przeglądaj grupy
                </Link>
              </p>
            )}
          </section>
        ))}

        {lastDismissed && (
          <div className="flex items-center justify-between gap-3 rounded-control bg-surface-2 px-3 py-2 text-sm">
            <p className="min-w-0">Ukryto sugestię: {lastDismissed.user.name}</p>
            <Button id={SUGGESTION_RESTORE_ID} size="sm" variant="ghost" onClick={onRestore}>
              Cofnij
            </Button>
          </div>
        )}
      </div>
    </Panel>
  );
}

function SuggestionTile({
  suggestion,
  headingLevel: Heading,
  sent,
  onSend,
  onCancel,
  onDismiss,
}: {
  suggestion: Suggestion;
  headingLevel: "h3" | "h4";
  sent: boolean;
  onSend: (s: Suggestion) => void;
  onCancel: (s: Suggestion) => void;
  onDismiss: (s: Suggestion) => void;
}) {
  const { user, sphere, reason } = suggestion;
  const work = sphere === "praca";
  const ReasonIcon = work ? Users : Heart;
  const actionLabel = work ? "Połącz" : "Dodaj do znajomych";
  const context = work ? user.company ?? user.city : user.city;

  return (
    <article className="relative flex h-full flex-col overflow-hidden rounded-control border border-line bg-surface">
      {/* Cover strip: flat hue tint plus one simple shape that hints at the sphere. */}
      <div
        aria-hidden
        style={{ "--h": user.hue } as CSSProperties}
        className="avatar-tint relative h-14 overflow-hidden"
      >
        {work ? (
          <span className="absolute -top-5 right-8 size-14 rotate-12 rounded-control bg-work/25" />
        ) : (
          <span className="absolute -bottom-8 left-1/2 size-16 rounded-full bg-life/35" />
        )}
      </div>

      <button
        type="button"
        onClick={() => onDismiss(suggestion)}
        aria-label={`Ukryj sugestię: ${user.name}`}
        className="absolute top-2 right-2 inline-flex size-8 items-center justify-center rounded-full bg-surface/90 text-muted hover:bg-surface hover:text-ink"
      >
        <X className="size-4" aria-hidden />
      </button>

      <div className="-mt-7 flex flex-1 flex-col gap-2 px-3 pb-3">
        <Avatar
          name={user.name}
          hue={user.hue}
          size="lg"
          online={user.online}
          className="self-start rounded-full ring-3 ring-surface"
        />
        <div className="min-w-0">
          <Heading className="text-[15px] leading-snug font-semibold">
            <Link href={`/profil/${user.handle}`} className="rounded-sm hover:underline">
              {user.name}
            </Link>
          </Heading>
          <p className="line-clamp-2 text-[13px] text-muted">{user.headline}</p>
          {context && <p className="text-[13px] text-muted">{context}</p>}
        </div>

        <p className="inline-flex items-start gap-1.5 text-[13px]">
          <ReasonIcon
            className={`mt-0.5 size-3.5 shrink-0 ${work ? "text-work-text" : "text-life-text"}`}
            aria-hidden
          />
          {reason}
        </p>

        <div className="mt-auto flex flex-col gap-2 pt-1">
          <SphereTag sphere={sphere} className="self-start" />
          {/* Button stays the first child in both states so it keeps keyboard focus. */}
          <div className="flex flex-row-reverse flex-wrap items-center justify-between gap-1">
            <Button
              id={suggestionActionId(user.handle)}
              size="sm"
              variant={sent ? "ghost" : work ? "work" : "life"}
              onClick={() => (sent ? onCancel(suggestion) : onSend(suggestion))}
              className={sent ? "" : "w-full"}
            >
              {sent ? (
                <>
                  Anuluj<span className="sr-only"> zaproszenie dla: {user.name}</span>
                </>
              ) : (
                <>
                  <UserPlus className="size-4" aria-hidden />
                  {actionLabel}
                  <span className="sr-only">: {user.name}</span>
                </>
              )}
            </Button>
            {sent && (
              <span className="inline-flex items-center gap-1.5 text-[13px] font-medium">
                <Check className="size-4 text-accent-text" aria-hidden />
                Zaproszenie wysłane
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
