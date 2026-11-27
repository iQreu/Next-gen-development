"use client";

import { useState } from "react";
import {
  Bell,
  BellOff,
  Check,
  Clock,
  Ellipsis,
  Flag,
  Handshake,
  Link2,
  MessageCircle,
  Pencil,
  Plus,
  UserCheck,
  UserMinus,
  UserPlus,
} from "lucide-react";
import type { Relation } from "@/lib/types";
import { useMode } from "@/components/mode";
import { Button, ButtonLink, buttonClass } from "@/components/ui/button";
import { MenuButton, type MenuItem } from "./menu-button";

/** One tie (friendship or work connection) can be absent, requested or established. */
type Tie = "brak" | "zaproszenie" | "jest";
interface Ties {
  friend: Tie;
  contact: Tie;
}

function tiesFrom(relation: Relation): Ties {
  return {
    friend: relation === "znajomy" || relation === "oba" ? "jest" : "brak",
    contact: relation === "kontakt" || relation === "oba" ? "jest" : "brak",
  };
}

interface Status {
  text: string;
  undo?: Ties;
}

const pressedBase =
  "inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors";

const overflowClass =
  "inline-flex size-10 items-center justify-center rounded-full border border-line bg-surface text-ink transition-colors hover:bg-surface-2";

export function RelationActions({
  name,
  firstName,
  relation,
  isMe,
  profileUrl,
}: {
  name: string;
  firstName: string;
  relation: Relation;
  isMe: boolean;
  profileUrl: string;
}) {
  const { mode } = useMode();
  const [ties, setTies] = useState<Ties>(() => tiesFrom(relation));
  const [following, setFollowing] = useState(relation !== "brak");
  const [status, setStatus] = useState<Status | null>(null);

  function update(next: Ties, text: string) {
    const previous = ties;
    setTies(next);
    setStatus({ text, undo: previous });
  }

  function copyLink() {
    const url = typeof window === "undefined" ? profileUrl : new URL(profileUrl, window.location.origin).toString();
    navigator.clipboard?.writeText(url).then(
      () => setStatus({ text: "Skopiowano link do profilu." }),
      () => setStatus({ text: "Nie udało się skopiować linku." }),
    );
  }

  const statusLine = (
    <div role="status" className="min-h-5 text-sm text-muted">
      {status && (
        <span className="inline-flex flex-wrap items-center gap-x-2">
          {status.text}
          {status.undo && (
            <button
              type="button"
              onClick={() => {
                setTies(status.undo!);
                setStatus({ text: "Cofnięto zmianę." });
              }}
              className="font-medium text-ink underline underline-offset-2"
            >
              Cofnij
            </button>
          )}
        </span>
      )}
    </div>
  );

  if (isMe) {
    const sections: MenuItem[] = ["Doświadczenie", "Wykształcenie", "Umiejętność", "Język", "Wydarzenie z życia"].map(
      (section) => ({
        label: section,
        onSelect: () => setStatus({ text: `Dodawanie sekcji „${section}” pojawi się w pełnej wersji.` }),
      }),
    );
    return (
      <div className="flex flex-col items-start gap-2 sm:items-end">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            onClick={() => setStatus({ text: "Edycja profilu pojawi się w pełnej wersji." })}
          >
            <Pencil className="size-4" aria-hidden />
            Edytuj profil
          </Button>
          <MenuButton label="Dodaj sekcję" items={sections} className={buttonClass("secondary")} align="end">
            <Plus className="size-4" aria-hidden />
            Dodaj sekcję
          </MenuButton>
          <MenuButton
            label="Więcej działań"
            className={overflowClass}
            items={[{ label: "Kopiuj link do profilu", icon: Link2, onSelect: copyLink }]}
          >
            <Ellipsis className="size-5" aria-hidden />
          </MenuButton>
        </div>
        {statusLine}
      </div>
    );
  }

  const friendButton =
    ties.friend === "brak" ? (
      <Button
        key="friend"
        variant="life"
        aria-pressed={false}
        onClick={() => update({ ...ties, friend: "zaproszenie" }, "Wysłano zaproszenie do znajomych.")}
      >
        <UserPlus className="size-4" aria-hidden />
        Dodaj do znajomych
      </Button>
    ) : (
      <button
        key="friend"
        type="button"
        aria-pressed
        onClick={() =>
          ties.friend === "zaproszenie"
            ? update({ ...ties, friend: "brak" }, "Anulowano zaproszenie do znajomych.")
            : update({ ...ties, friend: "brak" }, `Usunięto ze znajomych: ${name}.`)
        }
        className={`${pressedBase} border-life bg-life-soft text-life-text hover:bg-surface-2`}
      >
        {ties.friend === "jest" ? (
          <UserCheck className="size-4" aria-hidden />
        ) : (
          <Clock className="size-4" aria-hidden />
        )}
        {ties.friend === "jest" ? "Znajomi" : "Zaproszono do znajomych"}
      </button>
    );

  const contactButton =
    ties.contact === "brak" ? (
      <Button
        key="contact"
        variant="work"
        aria-pressed={false}
        onClick={() => update({ ...ties, contact: "zaproszenie" }, "Wysłano zaproszenie do kontaktów.")}
      >
        <Handshake className="size-4" aria-hidden />
        Połącz zawodowo
      </Button>
    ) : (
      <button
        key="contact"
        type="button"
        aria-pressed
        onClick={() =>
          ties.contact === "zaproszenie"
            ? update({ ...ties, contact: "brak" }, "Anulowano zaproszenie do kontaktów.")
            : update({ ...ties, contact: "brak" }, `Usunięto z kontaktów: ${name}.`)
        }
        className={`${pressedBase} border-work bg-work-soft text-work-text hover:bg-surface-2`}
      >
        {ties.contact === "jest" ? <Check className="size-4" aria-hidden /> : <Clock className="size-4" aria-hidden />}
        {ties.contact === "jest" ? "Kontakt" : "Zaproszono do kontaktów"}
      </button>
    );

  // The work tie leads in work mode, the friendship in life and balanced modes.
  const relationButtons = mode === "praca" ? [contactButton, friendButton] : [friendButton, contactButton];

  const menuItems: MenuItem[] = [
    { label: "Kopiuj link do profilu", icon: Link2, onSelect: copyLink },
    following
      ? {
          label: "Przestań obserwować",
          icon: BellOff,
          onSelect: () => {
            setFollowing(false);
            setStatus({ text: `Nie obserwujesz już: ${name}.` });
          },
        }
      : {
          label: "Obserwuj",
          icon: Bell,
          onSelect: () => {
            setFollowing(true);
            setStatus({ text: `Obserwujesz: ${name}.` });
          },
        },
  ];
  if (ties.friend === "jest") {
    menuItems.push({
      label: "Usuń ze znajomych",
      icon: UserMinus,
      onSelect: () => update({ ...ties, friend: "brak" }, `Usunięto ze znajomych: ${name}.`),
    });
  }
  if (ties.contact === "jest") {
    menuItems.push({
      label: "Usuń z kontaktów",
      icon: UserMinus,
      onSelect: () => update({ ...ties, contact: "brak" }, `Usunięto z kontaktów: ${name}.`),
    });
  }
  menuItems.push({
    label: "Zgłoś profil",
    icon: Flag,
    danger: true,
    onSelect: () => setStatus({ text: "Dziękujemy. Sprawdzimy ten profil w ciągu 24 godzin." }),
  });

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <div className="flex flex-wrap items-center gap-2">
        {relationButtons}
        <ButtonLink href="/wiadomosci" variant="secondary">
          <MessageCircle className="size-4" aria-hidden />
          Wiadomość
        </ButtonLink>
        <MenuButton label={`Więcej działań: ${firstName}`} items={menuItems} className={overflowClass}>
          <Ellipsis className="size-5" aria-hidden />
        </MenuButton>
      </div>
      {statusLine}
    </div>
  );
}
