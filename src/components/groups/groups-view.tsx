"use client";

import { Compass, Users } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import type { Group } from "@/lib/types";
import { groups } from "@/lib/data";
import { useMode } from "@/components/mode";
import { Button } from "@/components/ui/button";
import { sphereLabel } from "@/components/ui/sphere-tag";
import { CreateGroupDialog } from "./create-group-dialog";
import { GroupTile } from "./group-tile";
import { addCreatedGroup, useMembership } from "./membership";

type Tab = "twoje" | "odkrywaj";

const tabs: { value: Tab; label: string }[] = [
  { value: "twoje", label: "Twoje grupy" },
  { value: "odkrywaj", label: "Odkrywaj" },
];

export function GroupsView() {
  const { mode, setMode, shows } = useMode();
  const { created, statusOf } = useMembership();
  const [tab, setTab] = useState<Tab>("twoje");
  /** Groups toggled while on a tab stay on that tab until the user switches, so tiles don't jump away. */
  const [stay, setStay] = useState<Record<string, Tab>>({});
  const [announcement, setAnnouncement] = useState("");
  const [hiddenCreated, setHiddenCreated] = useState<Group | null>(null);
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>({ twoje: null, odkrywaj: null });

  const createdSlugs = new Set(created.map((g) => g.slug));
  const visible = [...created, ...groups].filter((g) => shows(g.sphere));
  const actualTab = (g: Group): Tab => (statusOf(g) === "joined" ? "twoje" : "odkrywaj");
  const listed = visible.filter((g) => (stay[g.slug] ?? actualTab(g)) === tab);
  const counts: Record<Tab, number> = {
    twoje: visible.filter((g) => actualTab(g) === "twoje").length,
    odkrywaj: visible.filter((g) => actualTab(g) === "odkrywaj").length,
  };

  function selectTab(next: Tab, focus = false) {
    setTab(next);
    setStay({});
    if (focus) tabRefs.current[next]?.focus();
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const index = tabs.findIndex((t) => t.value === tab);
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
    if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = tabs.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    selectTab(tabs[nextIndex]!.value, true);
  }

  function handleCreate(group: Group) {
    addCreatedGroup(group);
    selectTab("twoje");
    setAnnouncement(`Utworzono grupę ${group.name}`);
    setHiddenCreated(shows(group.sphere) ? null : group);
  }

  const modeNote =
    mode === "wszystko"
      ? "Społeczności z pracy i z życia, do których należysz, oraz takie, które mogą Ci się spodobać."
      : `Widzisz grupy ze sfery ${sphereLabel(mode)}. Przełącz tryb na Wszystko, żeby zobaczyć pozostałe.`;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-xl">
          <h1 className="text-3xl font-semibold">Grupy</h1>
          <p className="mt-1.5 text-muted">{modeNote}</p>
        </div>
        <CreateGroupDialog onCreate={handleCreate} />
      </div>

      {hiddenCreated && !shows(hiddenCreated.sphere) && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-control border border-line bg-accent-soft p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <p>
            Grupa „{hiddenCreated.name}” należy do sfery {sphereLabel(hiddenCreated.sphere)}, więc
            w obecnym trybie jej nie widać.
          </p>
          <Button size="sm" variant="secondary" onClick={() => setMode("wszystko")}>
            Pokaż wszystkie grupy
          </Button>
        </div>
      )}

      <div role="tablist" aria-label="Widok grup" className="flex w-full gap-1 self-start rounded-full border border-line bg-surface p-1 sm:w-auto">
        {tabs.map(({ value, label }) => {
          const selected = value === tab;
          return (
            <button
              key={value}
              ref={(node) => {
                tabRefs.current[value] = node;
              }}
              type="button"
              role="tab"
              id={`grupy-tab-${value}`}
              aria-selected={selected}
              aria-controls="grupy-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => selectTab(value)}
              onKeyDown={onTabKeyDown}
              className={`inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium transition-colors sm:flex-none ${
                selected ? "bg-accent text-on-accent" : "text-muted hover:bg-surface-2 hover:text-ink"
              }`}
            >
              {label}
              <span
                className={`min-w-5 rounded-full px-1.5 text-xs leading-5 ${
                  selected ? "bg-surface/20" : "bg-surface-2"
                }`}
              >
                {counts[value]}
              </span>
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id="grupy-panel"
        aria-labelledby={`grupy-tab-${tab}`}
        tabIndex={0}
        className="rounded-panel"
      >
        {listed.length > 0 ? (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {listed.map((group) => (
              <li key={group.slug}>
                <GroupTile
                  group={group}
                  createdByMe={createdSlugs.has(group.slug)}
                  onAnnounce={(message) => {
                    setStay((current) => ({ ...current, [group.slug]: tab }));
                    setAnnouncement(message);
                  }}
                />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState tab={tab} mode={mode} onDiscover={() => selectTab("odkrywaj", true)} />
        )}
      </div>

      <p role="status" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

function EmptyState({
  tab,
  mode,
  onDiscover,
}: {
  tab: Tab;
  mode: ReturnType<typeof useMode>["mode"];
  onDiscover: () => void;
}) {
  const inSphere = mode === "wszystko" ? "" : ` w sferze ${sphereLabel(mode)}`;
  const Icon = tab === "twoje" ? Users : Compass;
  return (
    <div className="flex flex-col items-center gap-3 rounded-panel border border-dashed border-line px-6 py-12 text-center">
      <Icon className="size-8 text-muted" aria-hidden />
      {tab === "twoje" ? (
        <>
          <p className="max-w-sm">
            Nie należysz jeszcze do żadnej grupy{inSphere}. Zacznij od przejrzenia propozycji.
          </p>
          <Button variant="primary" size="sm" onClick={onDiscover}>
            Przejdź do Odkrywaj
          </Button>
        </>
      ) : (
        <p className="max-w-sm">
          Należysz już do wszystkich proponowanych grup{inSphere}. Utwórz własną, jeśli czegoś
          brakuje.
        </p>
      )}
    </div>
  );
}
