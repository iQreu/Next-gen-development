"use client";

import Link from "next/link";
import { Bookmark, BookmarkCheck, Cake, Check, Gift, MessageCircle } from "lucide-react";
import { useState } from "react";
import type { Job, User } from "@/lib/types";
import { getUser } from "@/lib/data";
import { useMode } from "@/components/mode";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { count, firstName } from "@/components/post/format";
import { RelationTag } from "./relation-tag";
import {
  birthdaysToday,
  onlinePeople,
  recommendedJobs,
  relationInSphere,
} from "./feed-data";

function BirthdayRow({ user }: { user: User }) {
  const [state, setState] = useState<"idle" | "writing" | "sent">("idle");
  const [wish, setWish] = useState(`Wszystkiego najlepszego, ${firstName(user)}!`);
  const inputId = `wish-${user.handle}`;

  return (
    <li className="space-y-2.5">
      <div className="flex items-center gap-3">
        <Link href={`/profil/${user.handle}`} className="shrink-0 rounded-full" tabIndex={-1} aria-hidden>
          <Avatar name={user.name} hue={user.hue} />
        </Link>
        <div className="min-w-0 flex-1">
          <Link href={`/profil/${user.handle}`} className="block truncate font-semibold hover:underline">
            {user.name}
          </Link>
          <p className="text-[13px] text-muted">Ma dziś urodziny</p>
        </div>
      </div>

      {state === "idle" && (
        <Button size="sm" variant="life" className="w-full" onClick={() => setState("writing")}>
          <Gift className="size-4" aria-hidden />
          Złóż życzenia
        </Button>
      )}

      {state === "writing" && (
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (wish.trim()) setState("sent");
          }}
        >
          <label htmlFor={inputId} className="sr-only">
            Treść życzeń dla: {user.name}
          </label>
          <textarea
            id={inputId}
            autoFocus
            rows={2}
            value={wish}
            onChange={(event) => setWish(event.target.value)}
            className="w-full resize-none rounded-control border border-line bg-surface-2 px-3 py-2 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-accent"
          />
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => setState("idle")}>
              Anuluj
            </Button>
            <Button size="sm" variant="life" type="submit" className="flex-1" disabled={!wish.trim()}>
              Wyślij życzenia
            </Button>
          </div>
        </form>
      )}

      <div role="status" aria-live="polite">
        {state === "sent" && (
          <p className="flex items-center gap-2 rounded-control bg-life-soft px-3 py-2 text-sm text-life-text">
            <Check className="size-4 shrink-0" aria-hidden />
            Wysłano życzenia
          </p>
        )}
      </div>
    </li>
  );
}

function JobRow({ job }: { job: Job }) {
  const [saved, setSaved] = useState(Boolean(job.saved));
  const people = job.peopleThere.map(getUser);

  return (
    <li className="flex gap-3 px-4 py-3">
      <Avatar name={job.company} hue={job.companyHue} shape="org" />
      <div className="min-w-0 flex-1">
        <Link href="/praca" className="block leading-snug font-semibold hover:underline">
          {job.title}
        </Link>
        <p className="flex flex-wrap gap-x-2 text-[13px] text-muted">
          <span>{job.company}</span>
          <span>{job.city}</span>
        </p>
        {people.length > 0 && (
          <p className="mt-1.5 flex items-center gap-2 text-xs text-muted">
            <span className="flex -space-x-1.5">
              {people.slice(0, 3).map((p) => (
                <Avatar key={p.handle} name={p.name} hue={p.hue} size="xs" className="rounded-full ring-2 ring-surface" />
              ))}
            </span>
            {count(people.length, "znajoma osoba tam pracuje", "znajome osoby tam pracują", "znajomych osób tam pracuje")}
          </p>
        )}
      </div>
      <button
        type="button"
        aria-pressed={saved}
        aria-label={saved ? `Usuń z zapisanych: ${job.title}` : `Zapisz ofertę: ${job.title}`}
        onClick={() => setSaved(!saved)}
        className={`-mr-1.5 flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-surface-2 ${
          saved ? "text-work-text" : "text-muted hover:text-ink"
        }`}
      >
        {saved ? <BookmarkCheck className="size-[18px]" aria-hidden /> : <Bookmark className="size-[18px]" aria-hidden />}
      </button>
    </li>
  );
}

function BirthdaysPanel() {
  return (
    <Panel aria-labelledby="birthdays-title" className="p-4">
      <h2 id="birthdays-title" className="mb-3 flex items-center gap-2 text-base font-semibold">
        <span className="flex size-7 items-center justify-center rounded-full bg-life-soft text-life-text">
          <Cake className="size-4" aria-hidden />
        </span>
        Urodziny
      </h2>
      <ul className="space-y-4">
        {birthdaysToday.map((user) => (
          <BirthdayRow key={user.handle} user={user} />
        ))}
      </ul>
    </Panel>
  );
}

function JobsPanel() {
  return (
    <Panel aria-labelledby="jobs-title">
      <PanelHeader
        title={<span id="jobs-title">Oferty dla Ciebie</span>}
        action={
          <Link href="/praca" className="text-sm font-medium text-accent-text hover:underline">
            Wszystkie oferty
          </Link>
        }
      />
      <ul className="divide-y divide-line pb-1">
        {recommendedJobs.map((job) => (
          <JobRow key={job.id} job={job} />
        ))}
      </ul>
    </Panel>
  );
}

function AvailablePanel() {
  const { mode } = useMode();
  const people = onlinePeople.filter((u) => relationInSphere(u.relation, mode));
  const who =
    mode === "praca" ? "Twoich kontaktów" : mode === "zycie" ? "Twoich znajomych" : "Twojej sieci";

  return (
    <Panel aria-labelledby="online-title">
      <PanelHeader
        title={
          <span id="online-title" className="flex items-center gap-2">
            Dostępni teraz
            <span className="rounded-full bg-surface-2 px-2 text-xs font-medium text-muted">
              {people.length}
            </span>
          </span>
        }
      />
      {people.length === 0 ? (
        <p className="px-4 pb-4 text-sm text-muted">
          Nikt z {who} nie jest teraz dostępny. Zajrzyj później albo napisz wiadomość.
        </p>
      ) : (
        <ul className="px-2 pb-2">
          {people.map((user) => (
            <li key={user.handle} className="flex items-center gap-3 rounded-control px-2 py-2 hover:bg-surface-2">
              <Avatar name={user.name} hue={user.hue} size="sm" online />
              <div className="min-w-0 flex-1">
                <Link href={`/profil/${user.handle}`} className="block truncate text-sm font-medium hover:underline">
                  {user.name}
                </Link>
                <RelationTag user={user} className="mt-0.5" />
              </div>
              <Link
                href="/wiadomosci"
                aria-label={`Napisz do: ${user.name}`}
                className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink"
              >
                <MessageCircle className="size-4" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** Birthdays, job picks and who is online; panels follow the mode. */
export function RightRail() {
  const { shows } = useMode();
  return (
    <div className="space-y-4">
      {shows("zycie") && birthdaysToday.length > 0 && <BirthdaysPanel />}
      {shows("praca") && recommendedJobs.length > 0 && <JobsPanel />}
      <AvailablePanel />
    </div>
  );
}
