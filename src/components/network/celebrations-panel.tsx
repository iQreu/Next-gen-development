"use client";

import Link from "next/link";
import { Award, Cake, Check } from "lucide-react";
import { useState } from "react";
import type { Mode } from "@/lib/types";
import { getUser, ME, users } from "@/lib/data";
import { plural } from "@/lib/groups-data";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { workAnniversaries } from "./network-data";

const titles: Record<Mode, string> = {
  wszystko: "Urodziny i rocznice",
  zycie: "Urodziny",
  praca: "Rocznice w pracy",
};

export function CelebrationsPanel({ mode }: { mode: Mode }) {
  const [sent, setSent] = useState<Record<string, boolean>>({});

  const birthdays = mode === "praca" ? [] : users.filter((u) => u.birthdayToday && u.handle !== ME);
  const anniversaries = mode === "zycie" ? [] : workAnniversaries;

  const items = [
    ...birthdays.map((user) => ({
      key: `b-${user.handle}`,
      user,
      icon: Cake,
      tone: "bg-life-soft text-life-text",
      text: "Ma dziś urodziny",
      action: "Złóż życzenia",
      done: "Wysłano życzenia",
    })),
    ...anniversaries.map(({ handle, years, company }) => ({
      key: `a-${handle}`,
      user: getUser(handle),
      icon: Award,
      tone: "bg-work-soft text-work-text",
      text: `${years} ${plural(years, "rok", "lata", "lat")} w ${company}`,
      action: "Pogratuluj",
      done: "Wysłano gratulacje",
    })),
  ];

  return (
    <Panel aria-labelledby="celebrations-title">
      <PanelHeader title={<span id="celebrations-title">{titles[mode]}</span>} />
      {items.length === 0 ? (
        <p className="px-4 pb-4 text-sm text-muted">Dziś nikt nie świętuje. Zajrzyj jutro.</p>
      ) : (
        <ul className="flex flex-col gap-1 px-2 pb-2">
          {items.map(({ key, user, icon: Icon, tone, text, action, done }) => (
            <li key={key} className="flex items-start gap-3 rounded-control p-2">
              <span className="relative shrink-0">
                <Avatar name={user.name} hue={user.hue} size="md" />
                <span
                  aria-hidden
                  className={`absolute -right-1 -bottom-1 inline-flex size-5 items-center justify-center rounded-full ring-2 ring-surface ${tone}`}
                >
                  <Icon className="size-3" />
                </span>
              </span>
              <div className="min-w-0 flex-1">
                <Link
                  href={`/profil/${user.handle}`}
                  className="block truncate rounded-sm text-sm font-semibold hover:underline"
                >
                  {user.name}
                </Link>
                <p className="text-[13px] text-muted">{text}</p>
                <Button
                  size="sm"
                  variant={sent[key] ? "ghost" : "secondary"}
                  aria-disabled={sent[key] || undefined}
                  onClick={() => {
                    if (!sent[key]) setSent((current) => ({ ...current, [key]: true }));
                  }}
                  className="mt-1.5 -ml-0.5"
                >
                  {sent[key] ? (
                    <>
                      <Check className="size-3.5" aria-hidden />
                      {done}
                    </>
                  ) : (
                    action
                  )}
                  <span className="sr-only">: {user.name}</span>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
