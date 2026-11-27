"use client";

import { Bookmark, Sun } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { useMode } from "@/components/mode";
import type { JobListing } from "@/lib/jobs-data";

/** Calm note shown when the global mode is "Życie": jobs stay visible anyway. */
export function LifeModeNote() {
  const { mode, setMode } = useMode();
  if (mode !== "zycie") return null;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-control border border-line bg-surface px-4 py-3">
      <Sun className="size-5 shrink-0 text-life-text" aria-hidden />
      <p className="min-w-0 flex-1 text-sm">
        Jesteś w trybie Życie. Oferty pracy są zawsze widoczne tutaj.
      </p>
      <Button size="sm" variant="work" onClick={() => setMode("praca")}>
        Przełącz na Praca
      </Button>
    </div>
  );
}

/** Saved offers count with quick links, plus the job alerts switch. */
export function SavedPanel({
  savedJobs,
  alertsOn,
  onToggleAlerts,
  onOpenJob,
  className = "",
}: {
  savedJobs: JobListing[];
  alertsOn: boolean;
  onToggleAlerts: () => void;
  onOpenJob: (id: string) => void;
  className?: string;
}) {
  const count = savedJobs.length;
  const alertsId = useId();

  return (
    <Panel as="aside" aria-label="Zapisane oferty i alerty" className={`p-4 ${className}`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold">Zapisane oferty</h2>
        <span className="font-display text-xl font-semibold">{count}</span>
      </div>

      {count > 0 ? (
        <ul className="mt-2 space-y-0.5">
          {savedJobs.map((job) => (
            <li key={job.id}>
              <button
                type="button"
                onClick={() => onOpenJob(job.id)}
                className="flex w-full min-w-0 items-center gap-2 rounded-control px-2 py-1.5 text-left text-sm hover:bg-surface-2"
              >
                <Bookmark
                  className="size-3.5 shrink-0 text-accent-text"
                  fill="currentColor"
                  aria-hidden
                />
                <span className="min-w-0 truncate">
                  {job.title}
                  <span className="text-muted">, {job.company}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-muted">
          Nie masz jeszcze zapisanych ofert. Kliknij zakładkę przy ofercie, aby do niej wrócić.
        </p>
      )}

      <div className="mt-4 flex items-start justify-between gap-3 border-t border-line pt-4">
        <div className="min-w-0">
          <p id={`${alertsId}-label`} className="text-sm font-medium">
            Alerty o ofertach
          </p>
          <p id={`${alertsId}-desc`} className="text-[13px] text-muted">
            {alertsOn
              ? "Damy znać o nowych ofertach dla projektantów w Krakowie i zdalnie."
              : "Włącz, aby dostawać nowe oferty dopasowane do profilu."}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={alertsOn}
          aria-labelledby={`${alertsId}-label`}
          aria-describedby={`${alertsId}-desc`}
          onClick={onToggleAlerts}
          className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
            alertsOn ? "border-accent bg-accent" : "border-line bg-surface-2"
          }`}
        >
          <span
            aria-hidden
            className={`absolute left-0.5 size-[18px] rounded-full transition-transform ${
              alertsOn ? "translate-x-5 bg-on-accent" : "bg-muted"
            }`}
          />
        </button>
      </div>
    </Panel>
  );
}
