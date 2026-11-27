"use client";

import Link from "next/link";
import { ChevronLeft, Phone, UserRound, Video } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { SphereTag } from "@/components/ui/sphere-tag";
import { getUser } from "@/lib/data";
import type { Conversation, Job, Message, User } from "@/lib/types";
import { Composer } from "./composer";
import { firstName, parseTime, presenceLabel, relatedJob, workModeLabel } from "./utils";

const EMOJI_ONLY = /^(?:\p{Extended_Pictographic}|️|‍|\s)+$/u;

function isEmojiOnly(text: string) {
  return EMOJI_ONLY.test(text) && Array.from(text.trim()).length <= 6;
}

const iconButton =
  "inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink";

type Row =
  | { kind: "day"; key: string; label: string }
  | { kind: "message"; key: string; message: Message; first: boolean; last: boolean; clock?: string };

/** Splits messages into day separators and sender groups. */
function buildRows(messages: Message[]): Row[] {
  const rows: Row[] = [];
  const parsed = messages.map((m) => parseTime(m.time));
  messages.forEach((message, i) => {
    const { day, clock } = parsed[i];
    const prev = messages[i - 1];
    const next = messages[i + 1];
    const newDay = !prev || parsed[i - 1].day !== day;
    if (newDay) rows.push({ kind: "day", key: `day-${i}`, label: clock ? `${day}, ${clock}` : day });
    rows.push({
      kind: "message",
      key: `m-${i}`,
      message,
      first: newDay || prev.from !== message.from,
      last: !next || next.from !== message.from || parsed[i + 1].day !== day,
      clock,
    });
  });
  return rows;
}

function RecruiterCard({ user, job }: { user: User; job: Job }) {
  return (
    <aside
      aria-label="Oferta, której dotyczy rozmowa"
      className="mx-auto mb-5 w-full max-w-md rounded-control border border-line bg-surface p-3.5"
    >
      <p className="mb-3 text-xs text-muted">
        {firstName(user)} rekrutuje w firmie {job.company}
      </p>
      <div className="flex items-start gap-3">
        <Avatar name={job.company} hue={job.companyHue} shape="org" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug">{job.title}</p>
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[13px] text-muted">
            <span>{job.company}</span>
            <span>{job.city}</span>
            <span>{workModeLabel[job.workMode]}</span>
          </p>
          <p className="mt-1 text-[13px] font-medium text-work-text">{job.salary}</p>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
        <span className="text-xs text-muted">{job.applicants} kandydatów</span>
        <ButtonLink href="/praca" size="sm" variant="work">
          Zobacz ofertę
        </ButtonLink>
      </div>
    </aside>
  );
}

function TypingBubble({ user }: { user: User }) {
  return (
    <li className="flex items-end gap-2">
      <span aria-hidden className="flex w-8 shrink-0">
        <Avatar name={user.name} hue={user.hue} size="sm" />
      </span>
      <span className="inline-flex h-9 items-center gap-1 rounded-[1.125rem] rounded-bl-md bg-surface-2 px-3.5">
        <span className="sr-only">{firstName(user)} pisze</span>
        {[0, 150, 300].map((delay) => (
          <span
            key={delay}
            aria-hidden
            style={{ animationDelay: `${delay}ms` }}
            className="size-1.5 animate-pulse rounded-full bg-muted"
          />
        ))}
      </span>
    </li>
  );
}

interface ThreadProps {
  conversation: Conversation;
  typing: boolean;
  onSend: (text: string) => void;
  onBack: () => void;
}

export function Thread({ conversation, typing, onSend, onBack }: ThreadProps) {
  const user = getUser(conversation.withHandle);
  const job = conversation.sphere === "praca" ? relatedJob(user) : undefined;
  const scrollRef = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const rows = buildRows(conversation.messages);
  const profileHref = `/profil/${user.handle}`;
  const name = firstName(user);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [conversation.messages.length, typing]);

  return (
    <>
      <header className="flex items-center gap-1.5 border-b border-line px-2 py-2.5 md:gap-3 md:px-4">
        <button type="button" onClick={onBack} aria-label="Wróć do rozmów" className={`${iconButton} md:hidden`}>
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <Link href={profileHref} tabIndex={-1} aria-hidden className="flex shrink-0 rounded-full">
          <Avatar name={user.name} hue={user.hue} online={user.online} />
        </Link>
        <div className="min-w-0 flex-1 pl-1">
          <h2 id="thread-title" tabIndex={-1} className="truncate text-base font-semibold">
            <Link href={profileHref} className="hover:underline">
              {user.name}
            </Link>
          </h2>
          <p className="flex min-w-0 items-center gap-2 text-xs text-muted">
            <SphereTag sphere={conversation.sphere} className="hidden shrink-0 sm:inline-flex" />
            <span className="truncate">
              {conversation.sphere === "praca" ? user.headline : presenceLabel(user)}
            </span>
          </p>
        </div>
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            aria-label={`Zadzwoń do: ${user.name}`}
            onClick={() => setNotice("Połączenia głosowe pojawią się w kolejnej wersji Kinnect.")}
            className={iconButton}
          >
            <Phone className="size-[18px]" aria-hidden />
          </button>
          <button
            type="button"
            aria-label={`Rozmowa wideo z: ${user.name}`}
            onClick={() => setNotice("Rozmowy wideo pojawią się w kolejnej wersji Kinnect.")}
            className={iconButton}
          >
            <Video className="size-[18px]" aria-hidden />
          </button>
          <Link href={profileHref} aria-label={`Zobacz profil: ${user.name}`} className={iconButton}>
            <UserRound className="size-[18px]" aria-hidden />
          </Link>
        </div>
      </header>

      <p role="status" className={notice ? "border-b border-line bg-surface-2 px-4 py-2 text-[13px] text-muted" : "sr-only"}>
        {notice}
      </p>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-4 md:px-5">
        {job && <RecruiterCard user={user} job={job} />}

        {conversation.messages.length === 0 && !typing && (
          <div className="flex flex-col items-center gap-2 py-10 text-center">
            <Avatar name={user.name} hue={user.hue} size="lg" />
            <p className="font-medium">{user.name}</p>
            <p className="max-w-[32ch] text-sm text-muted">
              Nie macie jeszcze wiadomości. Napisz pierwszą, żeby zacząć rozmowę.
            </p>
          </div>
        )}

        <ol role="log" aria-live="polite" aria-label={`Wiadomości z: ${user.name}`} className="flex flex-col">
          {rows.map((row) => {
            if (row.kind === "day") {
              return (
                <li key={row.key} className="my-3 flex items-center gap-3 text-xs text-muted first:mt-0">
                  <span aria-hidden className="h-px flex-1 bg-line" />
                  <span>{row.label}</span>
                  <span aria-hidden className="h-px flex-1 bg-line" />
                </li>
              );
            }
            const { message, first, last, clock } = row;
            const mine = message.from === "me";
            const emoji = isEmojiOnly(message.text);
            const shape = mine
              ? `${first ? "" : "rounded-tr-md"} ${last ? "" : "rounded-br-md"}`
              : `${first ? "" : "rounded-tl-md"} ${last ? "" : "rounded-bl-md"}`;
            return (
              <li
                key={row.key}
                className={`flex items-end gap-2 ${mine ? "justify-end" : "justify-start"} ${first ? "mt-3" : "mt-0.5"}`}
              >
                {!mine && (
                  <span aria-hidden className="flex w-8 shrink-0">
                    {last && <Avatar name={user.name} hue={user.hue} size="sm" />}
                  </span>
                )}
                <div className={`flex max-w-[78%] flex-col md:max-w-[65%] ${mine ? "items-end" : "items-start"}`}>
                  <p
                    className={
                      emoji
                        ? "text-3xl leading-tight"
                        : `rounded-[1.125rem] px-3.5 py-2 leading-snug break-words whitespace-pre-wrap ${shape} ${
                            mine ? "bg-accent text-on-accent" : "bg-surface-2 text-ink"
                          }`
                    }
                  >
                    <span className="sr-only">{mine ? "Ty" : name}: </span>
                    {message.text}
                  </p>
                  {last && clock && <span className="mt-1 px-1 text-[11px] text-muted">{clock}</span>}
                </div>
              </li>
            );
          })}
          {typing && <TypingBubble user={user} />}
        </ol>
      </div>

      <Composer
        sphere={conversation.sphere}
        recipient={user.name}
        onSend={(text) => {
          setNotice(null);
          onSend(text);
        }}
      />
    </>
  );
}
