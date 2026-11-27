"use client";

import Link from "next/link";
import { ME } from "@/lib/data";
import type { User } from "@/lib/types";
import { genderOf, isContact, isFriend } from "@/lib/profile-data";
import { useMode } from "@/components/mode";
import { Avatar } from "@/components/ui/avatar";
import { Panel, PanelHeader } from "@/components/ui/panel";

const numberFormat = new Intl.NumberFormat("pl-PL");

/** How a listed person is tied to the signed-in user. */
function RelationTags({ person }: { person: User }) {
  if (person.handle === ME) {
    return <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent-text">To Ty</span>;
  }
  const friend = isFriend(person);
  const contact = isContact(person);
  if (!friend && !contact) {
    return <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">Nie znacie się</span>;
  }
  return (
    <span className="flex flex-wrap justify-end gap-1">
      {friend && (
        <span className="rounded-full bg-life-soft px-2 py-0.5 text-xs font-medium text-life-text">
          {genderOf(person) === "f" ? "Znajoma" : "Znajomy"}
        </span>
      )}
      {contact && (
        <span className="rounded-full bg-work-soft px-2 py-0.5 text-xs font-medium text-work-text">Kontakt</span>
      )}
    </span>
  );
}

function PeopleList({
  id,
  title,
  total,
  people,
  dot,
  empty,
}: {
  id: string;
  title: string;
  total: number;
  people: User[];
  dot: string;
  empty: string;
}) {
  return (
    <Panel aria-labelledby={id}>
      <PanelHeader
        title={
          <span id={id} className="flex items-center gap-2">
            <span aria-hidden className={`size-2 rounded-full ${dot}`} />
            {title}
          </span>
        }
        action={<span className="text-sm text-muted tabular-nums">{numberFormat.format(total)}</span>}
      />
      {people.length === 0 ? (
        <p className="px-4 pb-4 text-sm text-muted">{empty}</p>
      ) : (
        <ul className="divide-y divide-line px-4 pb-2">
          {people.map((person) => (
            <li key={person.handle} className="flex items-center gap-3 py-3">
              <span aria-hidden>
                <Avatar name={person.name} hue={person.hue} online={person.online} />
              </span>
              <div className="min-w-0 flex-1">
                <Link href={`/profil/${person.handle}`} className="font-semibold hover:underline">
                  {person.name}
                </Link>
                <p className="truncate text-sm text-muted">{person.headline}</p>
              </div>
              <RelationTags person={person} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function PeopleTab({
  friends,
  contacts,
  friendsCount,
  contactsCount,
  isMe,
}: {
  friends: User[];
  contacts: User[];
  friendsCount: number;
  contactsCount: number;
  isMe: boolean;
}) {
  const { mode } = useMode();

  const friendList = (
    <PeopleList
      key="znajomi"
      id="profil-lista-znajomi"
      title="Znajomi"
      total={friendsCount}
      people={friends}
      dot="bg-life"
      empty={isMe ? "Nie masz jeszcze znajomych. Zacznij od zaproszenia osób z Twojego miasta." : "Brak znajomych do pokazania."}
    />
  );
  const contactList = (
    <PeopleList
      key="kontakty"
      id="profil-lista-kontakty"
      title="Kontakty"
      total={contactsCount}
      people={contacts}
      dot="bg-work"
      empty={isMe ? "Nie masz jeszcze kontaktów. Zacznij od osób z Twojej firmy." : "Brak kontaktów do pokazania."}
    />
  );

  // Both kinds of ties side by side; the mode decides which one leads.
  return (
    <div>
      <h2 className="sr-only">Ludzie</h2>
      <p className="mb-4 text-sm text-muted">
        {isMe
          ? "Twoje dwie sieci obok siebie: znajomi z życia prywatnego i kontakty zawodowe."
          : "Kilka osób z obu sieci. Tagi pokazują, jak każda z nich jest powiązana z Tobą."}
      </p>
      <div className="grid gap-5 md:grid-cols-2">
        {mode === "praca" ? [contactList, friendList] : [friendList, contactList]}
      </div>
    </div>
  );
}
