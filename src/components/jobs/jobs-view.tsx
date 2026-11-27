"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import type { JobListing } from "@/lib/jobs-data";
import { ApplyDialog } from "./apply-dialog";
import { normalize } from "./format";
import { JobDetail } from "./job-detail";
import { emptyFilters, JobFiltersPanel, type JobFilters } from "./job-filters";
import { JobRow } from "./job-row";
import { Modal } from "./modal";
import { LifeModeNote, SavedPanel } from "./side-panels";

/* Split view kicks in at the lg breakpoint (1024px). */
const DESKTOP_QUERY = "(min-width: 1024px)";

function subscribeDesktop(notify: () => void) {
  const media = window.matchMedia(DESKTOP_QUERY);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

function useIsDesktop() {
  return useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );
}

function matches(job: JobListing, filters: JobFilters) {
  const query = normalize(filters.query);
  const city = normalize(filters.city);
  if (query && !normalize([job.title, job.company, ...job.tags].join(" ")).includes(query)) {
    return false;
  }
  if (city && !normalize(job.city).includes(city)) return false;
  if (filters.modes.length > 0 && !filters.modes.includes(job.workMode)) return false;
  if (filters.levels.length > 0 && !filters.levels.includes(job.level)) return false;
  if (filters.easyOnly && !job.easyApply) return false;
  if (filters.peopleOnly && job.people.length === 0) return false;
  return true;
}

export function JobsView({ jobs }: { jobs: JobListing[] }) {
  const isDesktop = useIsDesktop();
  const paneTitleId = useId();
  const sheetTitleId = useId();
  const listHeadingId = useId();

  const [filters, setFilters] = useState<JobFilters>(emptyFilters);
  const [selectedId, setSelectedId] = useState(jobs[0]?.id ?? "");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [applyId, setApplyId] = useState<string | null>(null);
  const [saved, setSaved] = useState(() => new Set(jobs.filter((j) => j.saved).map((j) => j.id)));
  const [applied, setApplied] = useState<Set<string>>(() => new Set());
  const [alertsOn, setAlertsOn] = useState(false);

  const filtered = jobs.filter((job) => matches(job, filters));
  const selected = filtered.find((job) => job.id === selectedId) ?? filtered[0];
  const applyJob = jobs.find((job) => job.id === applyId);
  const savedJobs = jobs.filter((job) => saved.has(job.id));
  const cities = [...new Set(jobs.map((job) => job.city))].sort((a, b) => a.localeCompare(b, "pl"));

  function openJob(id: string) {
    setSelectedId(id);
    setSheetOpen(!isDesktop);
  }

  function openSavedJob(id: string) {
    if (!filtered.some((job) => job.id === id)) setFilters(emptyFilters);
    openJob(id);
  }

  function toggleSaved(id: string) {
    setSaved((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function markApplied(id: string) {
    setApplied((prev) => new Set(prev).add(id));
  }

  const savedPanelProps = {
    savedJobs,
    alertsOn,
    onToggleAlerts: () => setAlertsOn((on) => !on),
    onOpenJob: openSavedJob,
  };

  const detailProps = (job: JobListing) => ({
    job,
    saved: saved.has(job.id),
    applied: applied.has(job.id),
    onToggleSave: () => toggleSaved(job.id),
    onApply: () => setApplyId(job.id),
  });

  return (
    <div className="space-y-4">
      <LifeModeNote />

      <div>
        <h1 className="text-3xl font-semibold">Oferty pracy</h1>
        <p className="mt-1 text-[15px] text-muted">
          Przy każdej ofercie widzisz widełki i osoby, które tam znasz.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
        <JobFiltersPanel
          filters={filters}
          onChange={setFilters}
          resultCount={filtered.length}
          cities={cities}
        />
        <SavedPanel {...savedPanelProps} className="hidden lg:block" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
        <section aria-labelledby={listHeadingId}>
          <h2 id={listHeadingId} className="sr-only">
            Lista ofert
          </h2>
          {filtered.length > 0 ? (
            <ul className="space-y-3">
              {filtered.map((job) => (
                <li key={job.id}>
                  <JobRow
                    job={job}
                    selected={isDesktop && job.id === selected?.id}
                    saved={saved.has(job.id)}
                    applied={applied.has(job.id)}
                    onSelect={() => openJob(job.id)}
                    onToggleSave={() => toggleSaved(job.id)}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <Panel className="px-5 py-8 text-center">
              <h3 className="text-lg font-semibold">Brak ofert dla tych filtrów</h3>
              <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
                Usuń jeden z filtrów albo wpisz inne miasto, a zobaczysz więcej ofert.
              </p>
              <Button className="mt-4" onClick={() => setFilters(emptyFilters)}>
                Wyczyść filtry
              </Button>
            </Panel>
          )}
        </section>

        <div className="hidden lg:sticky lg:top-[4.5rem] lg:block">
          {selected ? (
            <Panel
              key={selected.id}
              as="div"
              role="region"
              aria-labelledby={paneTitleId}
              tabIndex={0}
              className="max-h-[calc(100dvh-5.5rem)] overflow-y-auto"
            >
              <JobDetail {...detailProps(selected)} titleId={paneTitleId} />
            </Panel>
          ) : (
            <Panel className="px-6 py-10 text-center text-sm text-muted">
              Zmień filtry, a szczegóły wybranej oferty pojawią się tutaj.
            </Panel>
          )}
        </div>
      </div>

      <SavedPanel {...savedPanelProps} className="lg:hidden" />

      {sheetOpen && !isDesktop && selected && (
        <Modal
          onClose={() => setSheetOpen(false)}
          labelledBy={sheetTitleId}
          className="m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto border-0 pb-[env(safe-area-inset-bottom)]"
        >
          <div className="sticky top-0 z-10 flex items-center border-b border-line bg-surface px-3 py-2">
            <Button variant="ghost" size="sm" onClick={() => setSheetOpen(false)}>
              Wróć do listy
            </Button>
          </div>
          <div className="mx-auto max-w-2xl">
            <JobDetail {...detailProps(selected)} titleId={sheetTitleId} />
          </div>
        </Modal>
      )}

      {applyJob && (
        <ApplyDialog
          key={applyJob.id}
          job={applyJob}
          onClose={() => setApplyId(null)}
          onSent={() => markApplied(applyJob.id)}
        />
      )}
    </div>
  );
}
