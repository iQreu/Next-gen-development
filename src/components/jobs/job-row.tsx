"use client";

import { Bookmark, CircleCheck, Clock, Laptop, MapPin, Zap } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { workModeLabels, type JobListing } from "@/lib/jobs-data";
import { PeopleStack } from "./people-stack";

interface JobRowProps {
  job: JobListing;
  selected: boolean;
  saved: boolean;
  applied: boolean;
  onSelect: () => void;
  onToggleSave: () => void;
}

/**
 * One offer in the list. The title button stretches over the whole row,
 * the bookmark sits above it so both stay real, separate buttons.
 */
export function JobRow({ job, selected, saved, applied, onSelect, onToggleSave }: JobRowProps) {
  const metaId = `job-${job.id}-meta`;

  return (
    <article
      className={`relative flex gap-3 rounded-panel border p-4 transition-colors ${
        selected
          ? "border-accent bg-accent-soft"
          : "border-line bg-surface hover:bg-surface-2"
      }`}
    >
      {selected && (
        <span
          aria-hidden
          className="absolute inset-y-4 left-0 w-1 -translate-x-px rounded-r-full bg-accent"
        />
      )}

      <Avatar name={job.company} hue={job.companyHue} shape="org" size="md" />

      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2 pr-9">
          <h3 className="min-w-0 text-[15px] leading-snug font-semibold">
            <button
              type="button"
              onClick={onSelect}
              aria-current={selected ? "true" : undefined}
              aria-describedby={metaId}
              className="text-left after:absolute after:inset-0 after:rounded-panel after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-accent"
            >
              {job.title}
            </button>
          </h3>
        </div>

        <div id={metaId}>
          <p className="mt-0.5 text-sm text-ink">{job.company}</p>

          <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-muted">
            <li className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden />
              {job.city}
            </li>
            <li className="inline-flex items-center gap-1">
              <Laptop className="size-3.5" aria-hidden />
              {workModeLabels[job.workMode]}
            </li>
            <li className="inline-flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden />
              {job.posted}
            </li>
          </ul>

          <p className="mt-2 font-display text-base font-semibold text-ink">{job.salary}</p>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <PeopleStack people={job.people} className="pointer-events-none" />
          <div className="flex flex-wrap gap-1.5">
            {applied ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-work-soft px-2 py-0.5 text-xs font-medium text-work-text">
                <CircleCheck className="size-3.5" aria-hidden />
                Aplikacja wysłana
              </span>
            ) : (
              job.easyApply && (
                <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-xs font-medium text-ink">
                  <Zap className="size-3.5 text-accent-text" aria-hidden />
                  Szybka aplikacja
                </span>
              )
            )}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onToggleSave}
        aria-pressed={saved}
        aria-label={`Zapisz ofertę: ${job.title}, ${job.company}`}
        className={`absolute top-3 right-3 z-10 inline-flex size-9 items-center justify-center rounded-full transition-colors ${
          saved ? "text-accent-text hover:bg-surface" : "text-muted hover:bg-surface-2 hover:text-ink"
        }`}
      >
        <Bookmark className="size-[18px]" fill={saved ? "currentColor" : "none"} aria-hidden />
      </button>
    </article>
  );
}
