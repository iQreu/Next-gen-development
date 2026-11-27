"use client";

import {
  Bookmark,
  Check,
  CircleCheck,
  Clock,
  ExternalLink,
  Laptop,
  MapPin,
  MessageCircle,
  Minus,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button, ButtonLink, buttonClass } from "@/components/ui/button";
import { levelLabels, mySkills, workModeLabels, type JobListing } from "@/lib/jobs-data";
import { normalize, plural, relationTags } from "./format";

interface JobDetailProps {
  job: JobListing;
  saved: boolean;
  applied: boolean;
  onToggleSave: () => void;
  onApply: () => void;
  /** Id for the title, so a dialog can point aria-labelledby at it. */
  titleId: string;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line px-5 py-5 sm:px-6">
      <h3 className="mb-3 text-base font-semibold">{title}</h3>
      {children}
    </section>
  );
}

export function JobDetail({ job, saved, applied, onToggleSave, onApply, titleId }: JobDetailProps) {
  const skillSet = new Set(mySkills.map(normalize));
  const matched = job.skills.filter((s) => skillSet.has(normalize(s)));
  const missing = job.skills.filter((s) => !skillSet.has(normalize(s)));
  const matchRatio = job.skills.length ? matched.length / job.skills.length : 0;

  return (
    <article className="flex flex-col">
      {/* Header */}
      <header className="px-5 pt-5 pb-5 sm:px-6 sm:pt-6">
        <div className="flex items-start gap-4">
          <Avatar name={job.company} hue={job.companyHue} shape="org" size="lg" />
          <div className="min-w-0">
            <h2 id={titleId} className="text-2xl font-semibold">
              {job.title}
            </h2>
            <p className="mt-1 text-[15px] text-ink">
              {job.company}
              {job.companyInfo.industry && (
                <span className="text-muted">, {job.companyInfo.industry.toLowerCase()}</span>
              )}
            </p>
          </div>
        </div>

        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted">
          <li className="inline-flex items-center gap-1.5">
            <MapPin className="size-4" aria-hidden />
            {job.city}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Laptop className="size-4" aria-hidden />
            {workModeLabels[job.workMode]}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Clock className="size-4" aria-hidden />
            Dodana {job.posted}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Users className="size-4" aria-hidden />
            {job.applicants} {plural(job.applicants, "aplikacja", "aplikacje", "aplikacji")}
          </li>
        </ul>

        {/* Salary */}
        <div className="mt-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 rounded-control border border-line bg-surface-2 px-4 py-3.5">
          <div>
            <p className="text-[13px] text-muted">Wynagrodzenie</p>
            <p className="font-display text-2xl font-semibold text-ink">{job.salary}</p>
          </div>
          <p className="text-[13px] text-muted">
            Poziom: <span className="font-medium text-ink">{levelLabels[job.level]}</span>
          </p>
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-wrap gap-2">
          {job.easyApply ? (
            <Button
              variant={applied ? "secondary" : "primary"}
              onClick={applied ? undefined : onApply}
              aria-disabled={applied || undefined}
              className={applied ? "cursor-default hover:bg-surface" : ""}
            >
              {applied ? (
                <>
                  <CircleCheck className="size-4 text-work-text" aria-hidden />
                  Aplikacja wysłana
                </>
              ) : (
                "Aplikuj"
              )}
            </Button>
          ) : (
            <a
              href={job.companyInfo.website}
              target="_blank"
              rel="noreferrer"
              className={buttonClass("primary")}
            >
              Aplikuj na stronie firmy
              <ExternalLink className="size-4" aria-hidden />
              <span className="sr-only">(otwiera się w nowej karcie)</span>
            </a>
          )}
          <Button
            onClick={onToggleSave}
            aria-pressed={saved}
            className={saved ? "border-accent bg-accent-soft text-accent-text hover:bg-accent-soft" : ""}
          >
            <Bookmark className="size-4" fill={saved ? "currentColor" : "none"} aria-hidden />
            Zapisz ofertę
          </Button>
        </div>
      </header>

      {/* People you know */}
      <section className="border-t border-line px-5 py-5 sm:px-6">
        <h3 className="mb-1 text-base font-semibold">Twoi ludzie w {job.company}</h3>
        {job.people.length > 0 ? (
          <>
            <p className="mb-3 text-sm text-muted">
              Zapytaj, jak się tam pracuje, zanim wyślesz aplikację.
            </p>
            <ul className="divide-y divide-line rounded-control border border-line">
              {job.people.map((person) => (
                <li key={person.handle} className="flex flex-wrap items-center gap-3 p-3">
                  <Avatar name={person.name} hue={person.hue} size="md" online={person.online} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{person.name}</p>
                    <p className="truncate text-[13px] text-muted">{person.headline}</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {relationTags[person.relation].map((tag) => (
                        <span
                          key={tag.label}
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            tag.sphere === "praca"
                              ? "bg-work-soft text-work-text"
                              : "bg-life-soft text-life-text"
                          }`}
                        >
                          {tag.label}
                        </span>
                      ))}
                    </div>
                  </div>
                  <ButtonLink href="/wiadomosci" size="sm">
                    <MessageCircle className="size-3.5" aria-hidden />
                    Zapytaj o firmę
                    <span className="sr-only">: {person.name}</span>
                  </ButtonLink>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-sm text-muted">
            Nie znasz jeszcze nikogo w {job.company}. Zacznij od przejrzenia sieci i dodania
            osób z tej firmy do kontaktów.
          </p>
        )}
      </section>

      <Section title="O roli">
        <p className="text-[15px]">{job.summary}</p>
        {job.companyInfo.about && (
          <p className="mt-2 text-sm text-muted">
            {job.companyInfo.about} Firma ma {job.companyInfo.size}.
          </p>
        )}
      </Section>

      <Section title="Zakres obowiązków">
        <ul className="space-y-2">
          {job.responsibilities.map((item) => (
            <li key={item} className="flex gap-2.5">
              <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" />
              {item}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Tagi">
        <ul className="flex flex-wrap gap-1.5">
          {job.tags.map((tag) => (
            <li
              key={tag}
              className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[13px]"
            >
              {tag}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Dopasowanie do profilu">
        <p className="text-sm">
          Masz{" "}
          <span className="font-semibold">
            {matched.length} z {job.skills.length}
          </span>{" "}
          umiejętności, których szuka {job.company}.
        </p>
        <div aria-hidden className="mt-2.5 h-2 overflow-hidden rounded-full bg-surface-2">
          <div
            className="h-full rounded-full bg-accent"
            style={{ width: `${Math.round(matchRatio * 100)}%` }}
          />
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <h4 className="mb-2 text-sm font-semibold">Masz w profilu</h4>
            {matched.length > 0 ? (
              <ul className="space-y-1.5">
                {matched.map((skill) => (
                  <li key={skill} className="flex items-center gap-2 text-sm">
                    <Check className="size-4 shrink-0 text-work-text" aria-hidden />
                    {skill}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Żadna z Twoich umiejętności nie pasuje.</p>
            )}
          </div>
          <div>
            <h4 className="mb-2 text-sm font-semibold">Brakuje w profilu</h4>
            {missing.length > 0 ? (
              <ul className="space-y-1.5">
                {missing.map((skill) => (
                  <li key={skill} className="flex items-center gap-2 text-sm text-muted">
                    <Minus className="size-4 shrink-0" aria-hidden />
                    {skill}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Masz wszystko, czego szukają.</p>
            )}
          </div>
        </div>
      </Section>
    </article>
  );
}
