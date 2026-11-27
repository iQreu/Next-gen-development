"use client";

import { Check, MapPin, Search } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { levelLabels, workModeLabels } from "@/lib/jobs-data";
import type { Job, WorkMode } from "@/lib/types";
import { plural } from "./format";

export type Level = Job["level"];

export interface JobFilters {
  query: string;
  city: string;
  modes: WorkMode[];
  levels: Level[];
  easyOnly: boolean;
  peopleOnly: boolean;
}

export const emptyFilters: JobFilters = {
  query: "",
  city: "",
  modes: [],
  levels: [],
  easyOnly: false,
  peopleOnly: false,
};

export function hasActiveFilters(f: JobFilters) {
  return (
    f.query.trim() !== "" ||
    f.city.trim() !== "" ||
    f.modes.length > 0 ||
    f.levels.length > 0 ||
    f.easyOnly ||
    f.peopleOnly
  );
}

function toggle<T>(list: T[], value: T) {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function Chip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors ${
        pressed
          ? "border-accent bg-accent-soft text-accent-text"
          : "border-line bg-surface text-ink hover:bg-surface-2"
      }`}
    >
      {pressed && <Check className="size-3.5" aria-hidden />}
      {children}
    </button>
  );
}

function ChipGroup({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-wrap items-center gap-1.5">
      <span id={id} className="mr-1 text-[13px] text-muted">
        {label}
      </span>
      {children}
    </div>
  );
}

const modes: WorkMode[] = ["zdalnie", "hybrydowo", "stacjonarnie"];
const levels: Level[] = ["junior", "mid", "senior", "lead"];

const fieldClass =
  "flex h-10 min-w-0 items-center gap-2 rounded-full border border-line bg-surface-2 px-3.5 text-muted focus-within:border-accent focus-within:ring-2 focus-within:ring-accent";

export function JobFiltersPanel({
  filters,
  onChange,
  resultCount,
  cities,
}: {
  filters: JobFilters;
  onChange: (next: JobFilters) => void;
  resultCount: number;
  cities: string[];
}) {
  const cityListId = useId();
  const active = hasActiveFilters(filters);

  return (
    <Panel className="p-4">
      <form
        role="search"
        aria-label="Szukaj ofert"
        onSubmit={(e) => e.preventDefault()}
        className="grid gap-2 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
      >
        <label className={fieldClass}>
          <Search className="size-4 shrink-0" aria-hidden />
          <span className="sr-only">Stanowisko, firma lub umiejętność</span>
          <input
            type="search"
            value={filters.query}
            onChange={(e) => onChange({ ...filters, query: e.target.value })}
            placeholder="Stanowisko, firma lub umiejętność"
            className="w-full min-w-0 bg-transparent text-sm text-ink outline-none placeholder:text-muted"
          />
        </label>
        <label className={fieldClass}>
          <MapPin className="size-4 shrink-0" aria-hidden />
          <span className="sr-only">Miasto</span>
          <input
            type="search"
            list={cityListId}
            value={filters.city}
            onChange={(e) => onChange({ ...filters, city: e.target.value })}
            placeholder="Miasto"
            className="w-full min-w-0 bg-transparent text-sm text-ink outline-none placeholder:text-muted"
          />
          <datalist id={cityListId}>
            {cities.map((city) => (
              <option key={city} value={city} />
            ))}
          </datalist>
        </label>
      </form>

      <div className="mt-4 flex flex-col gap-3 xl:flex-row xl:flex-wrap xl:gap-x-6">
        <ChipGroup label="Tryb pracy">
          {modes.map((mode) => (
            <Chip
              key={mode}
              pressed={filters.modes.includes(mode)}
              onClick={() => onChange({ ...filters, modes: toggle(filters.modes, mode) })}
            >
              {workModeLabels[mode]}
            </Chip>
          ))}
        </ChipGroup>
        <ChipGroup label="Poziom">
          {levels.map((level) => (
            <Chip
              key={level}
              pressed={filters.levels.includes(level)}
              onClick={() => onChange({ ...filters, levels: toggle(filters.levels, level) })}
            >
              {levelLabels[level]}
            </Chip>
          ))}
        </ChipGroup>
        <div className="flex flex-wrap gap-1.5">
          <Chip
            pressed={filters.easyOnly}
            onClick={() => onChange({ ...filters, easyOnly: !filters.easyOnly })}
          >
            Tylko szybka aplikacja
          </Chip>
          <Chip
            pressed={filters.peopleOnly}
            onClick={() => onChange({ ...filters, peopleOnly: !filters.peopleOnly })}
          >
            Pracują tam moi ludzie
          </Chip>
        </div>
      </div>

      <div className="mt-4 flex min-h-8 flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <p role="status" className="text-sm">
          <span className="font-semibold">{resultCount}</span>{" "}
          {plural(resultCount, "oferta", "oferty", "ofert")}
          {active && ` ${plural(resultCount, "pasuje", "pasują", "pasuje")} do filtrów`}
        </p>
        {active && (
          <Button size="sm" variant="ghost" onClick={() => onChange(emptyFilters)}>
            Wyczyść filtry
          </Button>
        )}
      </div>
    </Panel>
  );
}
