"use client";

import { Briefcase, Globe, Lock, Plus, Sun, X } from "lucide-react";
import { useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import type { Group, Sphere } from "@/lib/types";
import { useMode } from "@/components/mode";
import { Button, buttonClass } from "@/components/ui/button";

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ł/g, "l")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function hueFrom(value: string) {
  let hash = 0;
  for (const char of value) hash = (hash * 31 + char.charCodeAt(0)) % 360;
  return hash;
}

function Choice({
  name,
  value,
  checked,
  onChange,
  icon,
  title,
  hint,
  tone,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  icon: ReactNode;
  title: string;
  hint?: string;
  tone: "work" | "life" | "neutral";
}) {
  const checkedTone =
    tone === "work"
      ? "has-[:checked]:border-work has-[:checked]:bg-work-soft"
      : tone === "life"
        ? "has-[:checked]:border-life has-[:checked]:bg-life-soft"
        : "has-[:checked]:border-accent has-[:checked]:bg-accent-soft";
  return (
    <label
      className={`flex cursor-pointer items-start gap-2.5 rounded-control border border-line bg-surface p-3 transition-colors hover:bg-surface-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${checkedTone}`}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onChange}
        className="sr-only"
      />
      <span aria-hidden className="mt-0.5 text-ink">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium">{title}</span>
        {hint && <span className="mt-0.5 block text-[13px] text-muted">{hint}</span>}
      </span>
    </label>
  );
}

/**
 * "Utwórz grupę" button + modal form.
 * Native <dialog> with showModal(): background is inert, Escape closes;
 * Tab is additionally wrapped inside the dialog and focus returns to the trigger.
 */
export function CreateGroupDialog({ onCreate }: { onCreate: (group: Group) => void }) {
  const { mode } = useMode();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const ids = useId();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [sphere, setSphere] = useState<Sphere>("praca");
  const [privacy, setPrivacy] = useState<Group["privacy"]>("publiczna");
  const [error, setError] = useState<string | null>(null);

  function open() {
    setName("");
    setDescription("");
    setSphere(mode === "zycie" ? "zycie" : "praca");
    setPrivacy("publiczna");
    setError(null);
    dialogRef.current?.showModal();
    nameRef.current?.focus();
  }

  function close() {
    dialogRef.current?.close();
  }

  function trapTab(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== "Tab" || !dialogRef.current) return;
    const nodes = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (node) => !(node instanceof HTMLInputElement && node.type === "radio" && !node.checked),
    );
    if (nodes.length === 0) return;
    const first = nodes[0]!;
    const last = nodes[nodes.length - 1]!;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 3) {
      setError("Nazwa musi mieć co najmniej 3 znaki.");
      nameRef.current?.focus();
      return;
    }
    onCreate({
      slug: `${slugify(trimmed) || "grupa"}-${Date.now().toString(36)}`,
      name: trimmed,
      sphere,
      privacy,
      members: 1,
      hue: hueFrom(trimmed),
      description: description.trim() || "Nowa grupa. Zaproś pierwsze osoby i napisz, o czym będziecie rozmawiać.",
      activity: "Nowa grupa",
      joined: true,
    });
    close();
  }

  const nameId = `${ids}-name`;
  const errorId = `${ids}-error`;
  const titleId = `${ids}-title`;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={open}
        aria-haspopup="dialog"
        className={buttonClass("primary")}
      >
        <Plus className="size-4" aria-hidden />
        Utwórz grupę
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onKeyDown={trapTab}
        onClose={() => triggerRef.current?.focus()}
        onClick={(event) => {
          // Click on the backdrop (the dialog element itself, outside the inner panel) closes.
          if (event.target === event.currentTarget) close();
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-panel border border-line bg-surface p-0 text-ink shadow-float backdrop:bg-paper/75"
      >
        <form onSubmit={submit} noValidate className="flex flex-col gap-5 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id={titleId} className="text-xl font-semibold">
                Nowa grupa
              </h2>
              <p className="mt-1 text-sm text-muted">
                Po utworzeniu zostaniesz administratorką i możesz zaprosić pierwsze osoby.
              </p>
            </div>
            <button
              type="button"
              onClick={close}
              aria-label="Zamknij"
              className="-mt-1 -mr-1 inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>

          <div>
            <label htmlFor={nameId} className="text-sm font-medium">
              Nazwa grupy
            </label>
            <input
              ref={nameRef}
              id={nameId}
              name="name"
              type="text"
              required
              maxLength={60}
              autoComplete="off"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (error) setError(null);
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              placeholder="np. Rowerem po Krakowie"
              className={`mt-1.5 h-11 w-full rounded-control border bg-surface-2 px-3 text-sm outline-none placeholder:text-muted focus:ring-2 focus:ring-accent ${
                error ? "border-danger" : "border-line"
              }`}
            />
            {error && (
              <p id={errorId} className="mt-1.5 text-[13px] text-danger">
                {error}
              </p>
            )}
          </div>

          <fieldset>
            <legend className="text-sm font-medium">Sfera</legend>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <Choice
                name="sphere"
                value="praca"
                checked={sphere === "praca"}
                onChange={() => setSphere("praca")}
                icon={<Briefcase className="size-4" />}
                title="Praca"
                tone="work"
              />
              <Choice
                name="sphere"
                value="zycie"
                checked={sphere === "zycie"}
                onChange={() => setSphere("zycie")}
                icon={<Sun className="size-4" />}
                title="Życie"
                tone="life"
              />
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-medium">Prywatność</legend>
            <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
              <Choice
                name="privacy"
                value="publiczna"
                checked={privacy === "publiczna"}
                onChange={() => setPrivacy("publiczna")}
                icon={<Globe className="size-4" />}
                title="Publiczna"
                hint="Posty widzi każdy, dołączyć można od razu."
                tone="neutral"
              />
              <Choice
                name="privacy"
                value="prywatna"
                checked={privacy === "prywatna"}
                onChange={() => setPrivacy("prywatna")}
                icon={<Lock className="size-4" />}
                title="Prywatna"
                hint="Posty widzą tylko członkowie, nowi proszą o dołączenie."
                tone="neutral"
              />
            </div>
          </fieldset>

          <div>
            <label htmlFor={`${ids}-description`} className="text-sm font-medium">
              Opis <span className="font-normal text-muted">(opcjonalnie)</span>
            </label>
            <textarea
              id={`${ids}-description`}
              name="description"
              rows={2}
              maxLength={200}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="mt-1.5 w-full resize-none rounded-control border border-line bg-surface-2 px-3 py-2 text-sm outline-none placeholder:text-muted focus:ring-2 focus:ring-accent"
            />
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={close}>
              Anuluj
            </Button>
            <Button type="submit" variant="primary">
              Utwórz grupę
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
