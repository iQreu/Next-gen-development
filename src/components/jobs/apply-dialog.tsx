"use client";

import { Check, CircleCheck, FileText, Upload, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { applicant, type JobListing } from "@/lib/jobs-data";
import { Modal } from "./modal";
import { peopleSentence } from "./format";

const steps = ["Dane kontaktowe", "CV", "Pytania"] as const;

interface ApplyDialogProps {
  job: JobListing;
  onClose: () => void;
  onSent: () => void;
}

const inputClass =
  "mt-1 h-10 w-full rounded-control border border-line bg-surface-2 px-3 text-[15px] text-ink outline-none placeholder:text-muted focus:border-accent focus-visible:ring-2 focus-visible:ring-accent";

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      {hint && <span className="ml-1 font-normal text-muted">{hint}</span>}
      {children}
    </label>
  );
}

/** Three-step quick apply in a modal, ending in a success state. */
export function ApplyDialog({ job, onClose, onSent }: ApplyDialogProps) {
  const titleId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(0);
  const [sent, setSent] = useState(false);

  const [name, setName] = useState(applicant.name);
  const [email, setEmail] = useState(applicant.email);
  const [phone, setPhone] = useState(applicant.phone);
  const [cvChoice, setCvChoice] = useState<"existing" | "upload">("existing");
  const [uploadName, setUploadName] = useState("");
  const [start, setStart] = useState("Za miesiąc");
  const [years, setYears] = useState("");
  const [note, setNote] = useState("");

  // Move focus to the step heading whenever the step (or result) changes.
  useEffect(() => {
    headingRef.current?.focus();
  }, [step, sent]);

  function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < steps.length - 1) {
      setStep(step + 1);
    } else {
      setSent(true);
      onSent();
    }
  }

  return (
    <Modal
      onClose={onClose}
      labelledBy={titleId}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-panel border border-line shadow-float"
    >
      <div className="flex items-start gap-3 border-b border-line px-5 py-4">
        <Avatar name={job.company} hue={job.companyHue} shape="org" size="sm" />
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-lg font-semibold">
            Aplikacja do {job.company}
          </h2>
          <p className="truncate text-sm text-muted">{job.title}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Zamknij"
          className="-mt-1 -mr-2 inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
        >
          <X className="size-5" aria-hidden />
        </button>
      </div>

      {sent ? (
        <div className="px-5 py-8 text-center">
          <CircleCheck className="mx-auto size-10 text-work-text" aria-hidden />
          <h3 ref={headingRef} tabIndex={-1} className="mt-3 text-xl font-semibold outline-none">
            Aplikacja wysłana do {job.company}
          </h3>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted">
            Status zobaczysz przy ofercie.
            {job.people.length > 0 &&
              ` ${peopleSentence(job.people).replace(/ tutaj$/, ` w ${job.company}`)}, więc możesz zapytać o kolejne etapy.`}
          </p>
          <Button variant="primary" className="mt-6" onClick={onClose}>
            Gotowe
          </Button>
        </div>
      ) : (
        <>
          <ol aria-label="Etapy aplikacji" className="flex gap-2 px-5 pt-4">
            {steps.map((label, index) => {
              const done = index < step;
              const current = index === step;
              return (
                <li
                  key={label}
                  aria-current={current ? "step" : undefined}
                  className="flex min-w-0 flex-1 flex-col gap-1.5"
                >
                  <span
                    aria-hidden
                    className={`h-1 rounded-full ${done || current ? "bg-accent" : "bg-surface-2"}`}
                  />
                  <span
                    className={`flex items-center gap-1.5 text-[13px] ${
                      current ? "font-semibold text-ink" : "text-muted"
                    }`}
                  >
                    <span
                      className={`inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                        done || current
                          ? "bg-accent text-on-accent"
                          : "border border-line text-muted"
                      }`}
                    >
                      {done ? (
                        <>
                          <Check className="size-3" aria-hidden />
                          <span className="sr-only">Ukończono: </span>
                        </>
                      ) : (
                        index + 1
                      )}
                    </span>
                    <span className="truncate">{label}</span>
                  </span>
                </li>
              );
            })}
          </ol>

          <form onSubmit={next} className="px-5 pt-5 pb-5">
            <h3 ref={headingRef} tabIndex={-1} className="text-base font-semibold outline-none">
              {steps[step]}
              <span className="sr-only">, krok {step + 1} z {steps.length}</span>
            </h3>

            {step === 0 && (
              <div className="mt-4 space-y-4">
                <Field label="Imię i nazwisko">
                  <input
                    className={inputClass}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    required
                  />
                </Field>
                <Field label="E-mail">
                  <input
                    type="email"
                    className={inputClass}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </Field>
                <Field label="Telefon" hint="(opcjonalnie)">
                  <input
                    type="tel"
                    className={inputClass}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    autoComplete="tel"
                  />
                </Field>
              </div>
            )}

            {step === 1 && (
              <fieldset className="mt-4 space-y-2.5">
                <legend className="sr-only">Wybierz CV</legend>
                <label
                  className={`flex cursor-pointer items-center gap-3 rounded-control border p-3 ${
                    cvChoice === "existing" ? "border-accent bg-accent-soft" : "border-line"
                  }`}
                >
                  <input
                    type="radio"
                    name="cv"
                    checked={cvChoice === "existing"}
                    onChange={() => setCvChoice("existing")}
                    className="size-4 accent-accent"
                  />
                  <FileText className="size-5 shrink-0 text-muted" aria-hidden />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{applicant.cvFile}</span>
                    <span className="block text-[13px] text-muted">{applicant.cvMeta}</span>
                  </span>
                </label>

                <div
                  className={`rounded-control border p-3 ${
                    cvChoice === "upload" ? "border-accent bg-accent-soft" : "border-line"
                  }`}
                >
                  <label className="flex cursor-pointer items-center gap-3">
                    <input
                      type="radio"
                      name="cv"
                      checked={cvChoice === "upload"}
                      onChange={() => setCvChoice("upload")}
                      className="size-4 accent-accent"
                    />
                    <Upload className="size-5 shrink-0 text-muted" aria-hidden />
                    <span className="text-sm font-medium">Prześlij nowe CV</span>
                  </label>
                  {cvChoice === "upload" && (
                    <div className="mt-3 pl-7">
                      <Field label="Plik CV" hint="(PDF lub DOCX, do 5 MB)">
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx"
                          required
                          onChange={(e) => setUploadName(e.target.files?.[0]?.name ?? "")}
                          className="mt-1 block w-full text-sm text-muted file:mr-3 file:h-8 file:rounded-full file:border file:border-line file:bg-surface file:px-3 file:text-[13px] file:font-medium file:text-ink"
                        />
                      </Field>
                      {uploadName && (
                        <p className="mt-1.5 text-[13px] text-muted">Wybrany plik: {uploadName}</p>
                      )}
                    </div>
                  )}
                </div>
              </fieldset>
            )}

            {step === 2 && (
              <div className="mt-4 space-y-4">
                <Field label="Kiedy możesz zacząć?">
                  <select
                    className={inputClass}
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                  >
                    <option>Od zaraz</option>
                    <option>Za miesiąc</option>
                    <option>Za 3 miesiące</option>
                  </select>
                </Field>
                <Field label="Ile lat pracujesz na podobnym stanowisku?">
                  <input
                    type="number"
                    min={0}
                    max={50}
                    inputMode="numeric"
                    className={inputClass}
                    value={years}
                    onChange={(e) => setYears(e.target.value)}
                    required
                  />
                </Field>
                <Field label={`Wiadomość do ${job.company}`} hint="(opcjonalnie)">
                  <textarea
                    rows={3}
                    className={`${inputClass} h-auto py-2`}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Napisz, dlaczego ta rola Cię interesuje"
                  />
                </Field>
              </div>
            )}

            <div className="mt-6 flex items-center justify-between gap-2">
              {step > 0 ? (
                <Button variant="ghost" onClick={() => setStep(step - 1)}>
                  Wstecz
                </Button>
              ) : (
                <Button variant="ghost" onClick={onClose}>
                  Anuluj
                </Button>
              )}
              <Button type="submit" variant="primary">
                {step === steps.length - 1 ? "Wyślij aplikację" : "Dalej"}
              </Button>
            </div>
          </form>
        </>
      )}
    </Modal>
  );
}
