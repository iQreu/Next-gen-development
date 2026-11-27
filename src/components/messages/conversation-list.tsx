"use client";

import { Search, SquarePen, X } from "lucide-react";
import { Menu } from "@/components/notifications/menu";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { sphereLabel } from "@/components/ui/sphere-tag";
import { getUser } from "@/lib/data";
import type { Conversation, Mode, User } from "@/lib/types";
import { genderOf, listTime } from "./utils";

const filters: { value: Mode; label: string }[] = [
  { value: "wszystko", label: "Wszystkie" },
  { value: "praca", label: "Praca" },
  { value: "zycie", label: "Życie" },
];

function unreadLabel(count: number) {
  if (count === 1) return "1 nieprzeczytana wiadomość";
  const lastTwo = count % 100;
  const last = count % 10;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) {
    return `${count} nieprzeczytane wiadomości`;
  }
  return `${count} nieprzeczytanych wiadomości`;
}

function relationLabel(user: User) {
  const f = genderOf(user) === "f";
  switch (user.relation) {
    case "znajomy":
      return f ? "Znajoma" : "Znajomy";
    case "kontakt":
      return "Kontakt zawodowy";
    case "oba":
      return f ? "Znajoma i kontakt" : "Znajomy i kontakt";
    default:
      return "Spoza Twojej sieci";
  }
}

interface ConversationListProps {
  conversations: Conversation[];
  totalCount: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
  query: string;
  onQueryChange: (query: string) => void;
  filter: Mode;
  onFilterChange: (filter: Mode) => void;
  people: User[];
  onStartConversation: (handle: string) => void;
  typing: Record<string, boolean>;
}

export function ConversationList({
  conversations,
  totalCount,
  selectedId,
  onSelect,
  query,
  onQueryChange,
  filter,
  onFilterChange,
  people,
  onStartConversation,
  typing,
}: ConversationListProps) {
  return (
    <>
      <div className="flex flex-col gap-3 border-b border-line px-4 pt-4 pb-3">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-semibold">Wiadomości</h1>
          <Menu
            label="Nowa wiadomość"
            heading="Napisz do"
            icon={<SquarePen className="size-[18px]" aria-hidden />}
            menuClassName="max-h-80 w-72 overflow-y-auto"
            items={people.map((person) => ({
              id: person.handle,
              label: `${person.name}, ${relationLabel(person)}`,
              onSelect: () => onStartConversation(person.handle),
              content: (
                <>
                  <Avatar name={person.name} hue={person.hue} size="sm" className="pointer-events-none" />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">{person.name}</span>
                    <span className="truncate text-xs text-muted">{relationLabel(person)}</span>
                  </span>
                </>
              ),
            }))}
          />
        </div>

        <div role="search">
          <label className="flex h-10 items-center gap-2 rounded-full bg-surface-2 px-3.5 text-muted focus-within:ring-2 focus-within:ring-accent">
            <Search className="size-4 shrink-0" aria-hidden />
            <span className="sr-only">Szukaj w rozmowach</span>
            <input
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Szukaj po imieniu"
              className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                aria-label="Wyczyść wyszukiwanie"
                onClick={() => onQueryChange("")}
                className="-mr-1.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full hover:bg-surface hover:text-ink"
              >
                <X className="size-4" aria-hidden />
              </button>
            )}
          </label>
        </div>

        <div
          role="group"
          aria-label="Pokaż rozmowy"
          className="grid grid-cols-3 gap-1 rounded-full border border-line bg-surface-2 p-1"
        >
          {filters.map(({ value, label }) => {
            const active = value === filter;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => onFilterChange(value)}
                className={`flex h-8 items-center justify-center gap-1.5 rounded-full text-[13px] font-medium transition-colors ${
                  active ? "bg-surface text-ink ring-1 ring-line" : "text-muted hover:text-ink"
                }`}
              >
                {value !== "wszystko" && (
                  <span
                    aria-hidden
                    className={`size-1.5 rounded-full ${value === "praca" ? "bg-work" : "bg-life"}`}
                  />
                )}
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {conversations.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-10 text-center">
          {query ? (
            <>
              <p className="font-medium">Nikogo takiego tu nie ma</p>
              <p className="max-w-[30ch] text-sm text-muted">
                Brak rozmów z osobą o imieniu „{query.trim()}”. Sprawdź pisownię albo zacznij nową rozmowę.
              </p>
              <Button size="sm" onClick={() => onQueryChange("")}>
                Wyczyść wyszukiwanie
              </Button>
            </>
          ) : (
            <>
              <p className="font-medium">
                {totalCount === 0 ? "Nie masz jeszcze rozmów" : `Brak rozmów w sferze ${sphereLabel(filter === "praca" ? "praca" : "zycie")}`}
              </p>
              <p className="max-w-[30ch] text-sm text-muted">
                Zacznij nową rozmowę przyciskiem obok tytułu albo pokaż rozmowy z obu sfer.
              </p>
              {filter !== "wszystko" && (
                <Button size="sm" onClick={() => onFilterChange("wszystko")}>
                  Pokaż wszystkie rozmowy
                </Button>
              )}
            </>
          )}
        </div>
      ) : (
        <ul aria-label="Rozmowy" className="flex-1 overflow-y-auto p-2">
          {conversations.map((conversation) => {
            const user = getUser(conversation.withHandle);
            const last = conversation.messages.at(-1);
            const selected = conversation.id === selectedId;
            const unread = conversation.unread > 0;
            const isTyping = typing[conversation.id];
            const f = genderOf(user) === "f";
            return (
              <li key={conversation.id}>
                <button
                  id={`conversation-${conversation.id}`}
                  type="button"
                  aria-current={selected ? "true" : undefined}
                  onClick={() => onSelect(conversation.id)}
                  className={`flex w-full items-center gap-3 rounded-control px-2.5 py-2.5 text-left transition-colors ${
                    selected ? "bg-accent-soft" : "hover:bg-surface-2"
                  }`}
                >
                  <span aria-hidden className="flex">
                    <Avatar name={user.name} hue={user.hue} online={user.online} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-center gap-2">
                      <span className={`truncate ${unread ? "font-semibold text-ink" : "font-medium"}`}>
                        {user.name}
                      </span>
                      <span
                        aria-hidden
                        title={sphereLabel(conversation.sphere)}
                        className={`size-1.5 shrink-0 rounded-full ${
                          conversation.sphere === "praca" ? "bg-work" : "bg-life"
                        }`}
                      />
                      <span className="sr-only">
                        , {sphereLabel(conversation.sphere)}
                        {user.online ? `, ${f ? "dostępna" : "dostępny"} teraz` : ""}
                      </span>
                      {last && (
                        <span
                          className={`ml-auto shrink-0 text-xs ${unread ? "font-semibold text-accent-text" : "text-muted"}`}
                        >
                          {listTime(last.time)}
                        </span>
                      )}
                    </span>
                    <span className="flex items-center gap-2">
                      <span
                        className={`truncate text-sm ${
                          isTyping ? "text-accent-text" : unread ? "font-semibold text-ink" : "text-muted"
                        }`}
                      >
                        {isTyping
                          ? "pisze…"
                          : last
                            ? `${last.from === "me" ? "Ty: " : ""}${last.text}`
                            : "Nowa rozmowa"}
                      </span>
                      {unread && (
                        <span className="ml-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-semibold text-on-accent">
                          <span aria-hidden>{conversation.unread}</span>
                          <span className="sr-only">{unreadLabel(conversation.unread)}</span>
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
