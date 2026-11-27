"use client";

import { MessagesSquare } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useMode } from "@/components/mode";
import { Panel } from "@/components/ui/panel";
import { getUser, ME, users } from "@/lib/data";
import { cannedReplies, fallbackReplies } from "@/lib/messages-data";
import type { Conversation, Mode, Sphere } from "@/lib/types";
import { ConversationList } from "./conversation-list";
import { Thread } from "./thread";
import { normalize, nowClock } from "./utils";

const TYPING_DELAY = 1500;
const REPLY_DELAY = 1700;

function isMobile() {
  return typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
}

function focusLater(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

/**
 * One inbox for both spheres. Owns all state: conversations (messages appended
 * locally), selection, local sphere filter, search and the "typing" simulation.
 */
export function Inbox({ initialConversations }: { initialConversations: Conversation[] }) {
  const { mode } = useMode();
  const [items, setItems] = useState(initialConversations);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [typing, setTyping] = useState<Record<string, boolean>>({});

  /*
   * The filter follows the global mode until the user picks something locally.
   * A local choice is remembered only for the mode it was made in, so flipping
   * the global switch brings the inbox back in line without an effect.
   */
  const [override, setOverride] = useState<{ filter: Mode; forMode: Mode } | null>(null);
  const filter: Mode = override && override.forMode === mode ? override.filter : mode;

  const selectedRef = useRef<string | null>(null);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach(clearTimeout);
      pending.clear();
    };
  }, []);

  function later(fn: () => void, ms: number) {
    const id = setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  }

  function select(id: string | null) {
    selectedRef.current = id;
    setSelectedId(id);
    if (id) {
      setItems((prev) => prev.map((c) => (c.id === id && c.unread ? { ...c, unread: 0 } : c)));
    }
  }

  function openConversation(id: string) {
    select(id);
    if (isMobile()) focusLater("thread-title");
  }

  function backToList() {
    const previous = selectedId;
    select(null);
    if (previous) focusLater(`conversation-${previous}`);
  }

  function startConversation(handle: string) {
    const existing = items.find((c) => c.withHandle === handle);
    setQuery("");
    if (existing) {
      openConversation(existing.id);
      return;
    }
    const user = getUser(handle);
    const sphere: Sphere =
      user.relation === "znajomy" || (filter === "zycie" && user.relation !== "kontakt")
        ? "zycie"
        : "praca";
    const conversation: Conversation = {
      id: `new-${handle}`,
      withHandle: handle,
      sphere,
      unread: 0,
      messages: [],
    };
    setItems((prev) => [conversation, ...prev]);
    openConversation(conversation.id);
  }

  function send(conversationId: string, text: string) {
    const conversation = items.find((c) => c.id === conversationId);
    if (!conversation) return;
    const mine = conversation.messages.filter((m) => m.from === "me").length;

    setItems((prev) => {
      const target = prev.find((c) => c.id === conversationId);
      if (!target) return prev;
      const updated = {
        ...target,
        messages: [...target.messages, { from: "me", text, time: nowClock() }],
      };
      return [updated, ...prev.filter((c) => c.id !== conversationId)];
    });

    // Simulated answer: typing indicator first, then a short canned reply.
    const pool = cannedReplies[conversation.withHandle] ?? fallbackReplies[conversation.sphere];
    const reply = pool[mine % pool.length];
    later(() => {
      setTyping((t) => ({ ...t, [conversationId]: true }));
      later(() => {
        setTyping((t) => ({ ...t, [conversationId]: false }));
        const isOpen = selectedRef.current === conversationId;
        setItems((prev) =>
          prev.map((c) =>
            c.id === conversationId
              ? {
                  ...c,
                  unread: isOpen ? 0 : c.unread + 1,
                  messages: [...c.messages, { from: c.withHandle, text: reply, time: nowClock() }],
                }
              : c,
          ),
        );
      }, REPLY_DELAY);
    }, TYPING_DELAY);
  }

  const q = normalize(query.trim());
  const visible = items.filter(
    (c) =>
      (filter === "wszystko" || c.sphere === filter) &&
      (!q || normalize(getUser(c.withHandle).name).includes(q)),
  );
  const selected = items.find((c) => c.id === selectedId) ?? null;
  const people = users.filter((u) => u.handle !== ME);

  return (
    <Panel
      as="div"
      className="flex h-[calc(100dvh-11rem)] min-h-[420px] overflow-hidden md:h-[calc(100dvh-8rem)]"
    >
      <div
        className={`min-w-0 flex-col md:flex md:w-[340px] md:shrink-0 md:border-r md:border-line ${
          selected ? "hidden" : "flex w-full"
        }`}
      >
        <ConversationList
          conversations={visible}
          totalCount={items.length}
          selectedId={selectedId}
          onSelect={openConversation}
          query={query}
          onQueryChange={setQuery}
          filter={filter}
          onFilterChange={(next) => setOverride({ filter: next, forMode: mode })}
          people={people}
          onStartConversation={startConversation}
          typing={typing}
        />
      </div>

      <section
        aria-label={selected ? undefined : "Rozmowa"}
        aria-labelledby={selected ? "thread-title" : undefined}
        className={`min-w-0 flex-1 flex-col ${selected ? "flex" : "hidden md:flex"}`}
      >
        {selected ? (
          <Thread
            key={selected.id}
            conversation={selected}
            typing={Boolean(typing[selected.id])}
            onSend={(text) => send(selected.id, text)}
            onBack={backToList}
          />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <span className="inline-flex size-14 items-center justify-center rounded-full bg-accent-soft text-accent-text">
              <MessagesSquare className="size-6" aria-hidden />
            </span>
            <h2 className="text-lg font-semibold">Wybierz rozmowę</h2>
            <p className="max-w-[34ch] text-sm text-muted">
              Kliknij rozmowę z listy albo zacznij nową, żeby napisać do znajomego lub kontaktu.
            </p>
          </div>
        )}
      </section>
    </Panel>
  );
}
