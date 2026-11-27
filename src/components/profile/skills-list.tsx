"use client";

import { useId, useState } from "react";
import { Check, Plus } from "lucide-react";
import { ME, getUser } from "@/lib/data";
import { plural, type Skill } from "@/lib/profile-data";
import { Avatar } from "@/components/ui/avatar";

const VISIBLE = 4;

function endorsersLine(skill: Skill, count: number, endorsedByMe: boolean) {
  const names = [
    ...(endorsedByMe ? ["Ty"] : []),
    ...skill.endorsers
      .filter((handle) => handle !== ME)
      .slice(0, 1)
      .map((handle) => getUser(handle).name),
  ];
  const others = count - names.length;
  if (others <= 0) return names.join(" i ");
  return `${names.join(", ")} i ${others} ${plural(others, ["inna osoba", "inne osoby", "innych osób"])}`;
}

/** Skills with endorsement counts; others can toggle their own endorsement. */
export function SkillsList({
  skills,
  canEndorse,
  level = "h3",
}: {
  skills: Skill[];
  canEndorse: boolean;
  level?: "h3" | "h4";
}) {
  const H = level;
  // Skills the signed-in user had already endorsed in the mock data start pressed.
  const [endorsed, setEndorsed] = useState<Set<string>>(
    () => new Set(skills.filter((s) => s.endorsers.includes(ME)).map((s) => s.name)),
  );
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  const visible = expanded ? skills : skills.slice(0, VISIBLE);

  function toggle(name: string) {
    setEndorsed((current) => {
      const next = new Set(current);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  return (
    <div>
      <ul id={listId} className="divide-y divide-line">
        {visible.map((skill) => {
          const mine = endorsed.has(skill.name);
          const base = skill.endorsements - (skill.endorsers.includes(ME) ? 1 : 0);
          const count = base + (mine ? 1 : 0);
          return (
            <li key={skill.name} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1">
                <H className="text-[15px] font-semibold">{skill.name}</H>
                <p className="mt-1 flex items-center gap-2 text-sm text-muted">
                  <span aria-hidden className="flex -space-x-1.5">
                    {skill.endorsers.slice(0, 3).map((handle) => {
                      const person = getUser(handle);
                      return (
                        <Avatar
                          key={handle}
                          name={person.name}
                          hue={person.hue}
                          size="xs"
                          className="rounded-full ring-2 ring-surface"
                        />
                      );
                    })}
                  </span>
                  <span>
                    <span className="font-medium text-ink tabular-nums">{count}</span>{" "}
                    {plural(count, ["potwierdzenie", "potwierdzenia", "potwierdzeń"])}
                  </span>
                </p>
                <p className="mt-0.5 text-sm text-muted">{endorsersLine(skill, count, mine)}</p>
              </div>
              {canEndorse && (
                <button
                  type="button"
                  aria-pressed={mine}
                  aria-label={`Potwierdź: ${skill.name}`}
                  onClick={() => toggle(skill.name)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors ${
                    mine
                      ? "border-work bg-work-soft text-work-text"
                      : "border-line bg-surface text-ink hover:bg-surface-2"
                  }`}
                >
                  {mine ? <Check className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
                  Potwierdź
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {skills.length > VISIBLE && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded((value) => !value)}
          className="mt-3 text-sm font-medium text-accent-text underline-offset-2 hover:underline"
        >
          {expanded ? "Pokaż mniej umiejętności" : `Pokaż wszystkie umiejętności (${skills.length})`}
        </button>
      )}
    </div>
  );
}
