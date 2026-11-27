"use client";

import { BellRing, CheckCheck } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { useMode } from "@/components/mode";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import type { Notification } from "@/lib/types";
import {
  categories,
  kindMeta,
  kindOf,
  pluralNotifications,
  type Category,
  type NotificationKind,
} from "./kinds";
import { NotificationItem, type Rsvp } from "./notification-item";
import { SettingsPanel } from "./settings-panel";

type Tab = "wszystkie" | "nieprzeczytane";

const tabs: { id: Tab; label: string }[] = [
  { id: "wszystkie", label: "Wszystkie" },
  { id: "nieprzeczytane", label: "Nieprzeczytane" },
];

const allEnabled = Object.fromEntries(categories.map((c) => [c.id, true])) as Record<Category, boolean>;

function focusLater(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

/** Undo information for the last "Wyłącz takie powiadomienia". */
type Muted = { kind: NotificationKind; category?: Category };

export function NotificationsView({ initialNotifications }: { initialNotifications: Notification[] }) {
  const { mode, shows, setMode } = useMode();
  const [items, setItems] = useState(initialNotifications);
  const [tab, setTab] = useState<Tab>("wszystkie");
  const [enabled, setEnabled] = useState(allEnabled);
  const [mutedKinds, setMutedKinds] = useState<NotificationKind[]>([]);
  const [lastMuted, setLastMuted] = useState<Muted | null>(null);
  const [wished, setWished] = useState<Record<string, boolean>>({});
  const [rsvp, setRsvp] = useState<Record<string, Rsvp>>({});

  const allowed = (n: Notification) => {
    const kind = kindOf(n);
    const category = kindMeta[kind].category;
    return (!category || enabled[category]) && !mutedKinds.includes(kind);
  };

  const inMode = items.filter((n) => shows(n.sphere));
  const hiddenByMode = items.length - inMode.length;
  const visible = inMode.filter(allowed);
  const unreadCount = visible.filter((n) => !n.read).length;
  const list = tab === "nieprzeczytane" ? visible.filter((n) => !n.read) : visible;
  const fresh = list.filter((n) => !n.read);
  const earlier = list.filter((n) => n.read);

  function setRead(id: string, read: boolean) {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read } : n)));
  }

  function markAllRead() {
    const ids = new Set(visible.map((n) => n.id));
    setItems((prev) => prev.map((n) => (ids.has(n.id) ? { ...n, read: true } : n)));
  }

  function mute(notification: Notification) {
    const kind = kindOf(notification);
    const category = kindMeta[kind].category;
    if (category) setEnabled((prev) => ({ ...prev, [category]: false }));
    else setMutedKinds((prev) => (prev.includes(kind) ? prev : [...prev, kind]));
    setLastMuted({ kind, category });
    focusLater("mute-undo");
  }

  function undoMute() {
    if (!lastMuted) return;
    const { kind, category } = lastMuted;
    if (category) setEnabled((prev) => ({ ...prev, [category]: true }));
    else setMutedKinds((prev) => prev.filter((k) => k !== kind));
    setLastMuted(null);
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const index = tabs.findIndex((t) => t.id === tab);
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? tabs.length - 1
          : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    setTab(tabs[next].id);
    focusLater(`tab-${tabs[next].id}`);
  }

  const mutedLabel = lastMuted
    ? lastMuted.category
      ? categories.find((c) => c.id === lastMuted.category)!.label.toLocaleLowerCase("pl")
      : kindMeta[lastMuted.kind].label
    : "";

  const renderItem = (n: Notification) => (
    <NotificationItem
      key={n.id}
      notification={n}
      onOpen={() => setRead(n.id, true)}
      onToggleRead={() => {
        setRead(n.id, !n.read);
        focusLater(`notification-${n.id}`);
      }}
      onMute={() => mute(n)}
      wished={Boolean(wished[n.id])}
      onWish={() => setWished((prev) => ({ ...prev, [n.id]: true }))}
      rsvp={rsvp[n.id]}
      onRsvp={(answer) => setRsvp((prev) => ({ ...prev, [n.id]: answer }))}
    />
  );

  return (
    <div className="mx-auto grid w-full max-w-[1024px] gap-5 lg:grid-cols-[minmax(0,680px)_minmax(0,1fr)] lg:items-start">
      <Panel className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 pt-4">
          <h1 className="text-xl font-semibold">Powiadomienia</h1>
          <Button size="sm" variant="ghost" onClick={markAllRead} disabled={unreadCount === 0} className="-mr-2">
            <CheckCheck className="size-4" aria-hidden />
            Oznacz wszystkie jako przeczytane
          </Button>
        </div>

        <div role="tablist" aria-label="Filtr powiadomień" className="mt-3 flex gap-1 border-b border-line px-2">
          {tabs.map(({ id, label }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                id={`tab-${id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls="notifications-panel"
                tabIndex={active ? 0 : -1}
                onClick={() => setTab(id)}
                onKeyDown={onTabKeyDown}
                className={`relative flex h-11 items-center gap-2 rounded-t-control px-3 text-sm font-medium transition-colors ${
                  active ? "text-ink" : "text-muted hover:text-ink"
                }`}
              >
                {label}
                {id === "nieprzeczytane" && unreadCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-semibold text-on-accent">
                    {unreadCount}
                  </span>
                )}
                {active && <span aria-hidden className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-full bg-accent" />}
              </button>
            );
          })}
        </div>

        {mode !== "wszystko" && hiddenByMode > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line bg-surface-2 px-4 py-2.5 text-[13px]">
            <p className="text-muted">
              Tryb {mode === "praca" ? "Praca" : "Życie"} ukrywa {hiddenByMode} {pluralNotifications(hiddenByMode)} z{" "}
              {mode === "praca" ? "życia prywatnego" : "pracy"}.
            </p>
            <button
              type="button"
              onClick={() => setMode("wszystko")}
              className="rounded-full font-medium text-accent-text hover:underline"
            >
              Pokaż wszystkie
            </button>
          </div>
        )}

        <div role="status" className={lastMuted ? "border-b border-line px-4 py-2.5" : "sr-only"}>
          {lastMuted && (
            <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[13px]">
              <span>Wyłączono powiadomienia: {mutedLabel}.</span>
              <button
                id="mute-undo"
                type="button"
                onClick={undoMute}
                className="rounded-full font-medium text-accent-text hover:underline"
              >
                Cofnij
              </button>
            </span>
          )}
        </div>

        <div id="notifications-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="p-2 pb-3">
          {list.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
              <span className="inline-flex size-14 items-center justify-center rounded-full bg-accent-soft text-accent-text">
                <BellRing className="size-6" aria-hidden />
              </span>
              {tab === "nieprzeczytane" ? (
                <>
                  <h2 className="text-lg font-semibold">Wszystko przeczytane</h2>
                  <p className="max-w-[36ch] text-sm text-muted">
                    Nowe powiadomienia pojawią się tutaj. Starsze znajdziesz w zakładce Wszystkie.
                  </p>
                  <Button size="sm" onClick={() => setTab("wszystkie")}>
                    Pokaż wszystkie powiadomienia
                  </Button>
                </>
              ) : (
                <>
                  <h2 className="text-lg font-semibold">Nic tu nie ma</h2>
                  <p className="max-w-[36ch] text-sm text-muted">
                    Włącz kategorie w ustawieniach powiadomień albo przełącz tryb na Wszystko.
                  </p>
                </>
              )}
            </div>
          ) : (
            <>
              {fresh.length > 0 && (
                <section aria-labelledby="notifications-new">
                  <h2 id="notifications-new" className="flex items-center gap-2 px-3 pt-2 pb-2 text-base font-semibold">
                    Nowe
                    <span className="text-sm font-normal text-muted">{fresh.length}</span>
                  </h2>
                  <ul className="flex flex-col gap-1">{fresh.map(renderItem)}</ul>
                </section>
              )}
              {earlier.length > 0 && (
                <section aria-labelledby="notifications-earlier" className={fresh.length > 0 ? "mt-3" : undefined}>
                  <h2 id="notifications-earlier" className="px-3 pt-2 pb-2 text-base font-semibold">
                    Wcześniej
                  </h2>
                  <ul className="flex flex-col gap-1">{earlier.map(renderItem)}</ul>
                </section>
              )}
            </>
          )}
        </div>
      </Panel>

      <SettingsPanel
        enabled={enabled}
        onToggle={(category, next) => {
          setEnabled((prev) => ({ ...prev, [category]: next }));
          if (lastMuted?.category === category) setLastMuted(null);
        }}
        mutedKinds={mutedKinds}
        onUnmuteKind={(kind) => {
          setMutedKinds((prev) => prev.filter((k) => k !== kind));
          if (lastMuted?.kind === kind) setLastMuted(null);
        }}
      />
    </div>
  );
}
