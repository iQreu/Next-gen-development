import { Briefcase, Cake, MapPin, Megaphone } from "lucide-react";
import type { User } from "@/lib/types";
import { companyHue, plural, type Profile } from "@/lib/profile-data";
import { Avatar } from "@/components/ui/avatar";
import { Panel } from "@/components/ui/panel";
import { CoverPattern } from "./cover-pattern";
import { RelationActions } from "./relation-actions";

const numberFormat = new Intl.NumberFormat("pl-PL");

function firstNameOf(name: string) {
  return name.split(" ")[0] ?? name;
}

function MutualLine({ user, mutual }: { user: User; mutual: User[] }) {
  const { mutualFriends: friends, mutualConnections: contacts } = user;
  const parts: string[] = [];
  if (friends > 0) parts.push(`${friends} ${plural(friends, ["wspólny znajomy", "wspólnych znajomych", "wspólnych znajomych"])}`);
  if (contacts > 0) parts.push(`${contacts} ${plural(contacts, ["wspólny kontakt", "wspólne kontakty", "wspólnych kontaktów"])}`);

  if (parts.length === 0) {
    return <p className="text-sm text-muted">Nie macie jeszcze wspólnych znajomych ani kontaktów.</p>;
  }

  const names = mutual.slice(0, 2).map((u) => firstNameOf(u.name));
  return (
    <div className="flex items-center gap-3">
      {mutual.length > 0 && (
        <span aria-hidden className="flex shrink-0 -space-x-2">
          {mutual.map((u) => (
            <Avatar key={u.handle} name={u.name} hue={u.hue} size="sm" className="rounded-full ring-2 ring-surface" />
          ))}
        </span>
      )}
      <p className="text-sm text-muted">
        <span className="font-medium text-ink">{parts.join(", ")}</span>
        {names.length > 0 && <span>, w tym {names.join(" i ")}</span>}
      </p>
    </div>
  );
}

function Count({ value, label, dot }: { value: number; label: string; dot: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="flex items-center gap-1.5 text-sm text-muted">
        <span aria-hidden className={`size-2 rounded-full ${dot}`} />
        {label}
      </dt>
      <dd className="font-display text-3xl leading-tight font-semibold tabular-nums">{numberFormat.format(value)}</dd>
    </div>
  );
}

export function ProfileHeader({
  user,
  profile,
  isMe,
  mutual,
}: {
  user: User;
  profile: Profile;
  isMe: boolean;
  mutual: User[];
}) {
  const current = profile.experience.find((e) => e.period.to === undefined);
  const company = user.company ?? current?.company;
  const hue = company ? companyHue(company, current?.companyHue ?? user.hue) : 0;

  return (
    <Panel aria-labelledby="profil-imie">
      <CoverPattern seed={user.handle} hue={user.hue} />

      <div className="px-4 pb-5 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="-mt-16 rounded-full bg-surface p-1.5 sm:-mt-20">
            <Avatar name={user.name} hue={user.hue} size="2xl" online={user.online} />
          </div>
          <RelationActions
            name={user.name}
            firstName={firstNameOf(user.name)}
            relation={user.relation}
            isMe={isMe}
            profileUrl={`/profil/${user.handle}`}
          />
        </div>

        <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="min-w-0">
            <h1 id="profil-imie" className="font-display text-3xl font-semibold sm:text-4xl">
              {user.name}
            </h1>
            <p className="mt-1 text-base sm:text-lg">{user.headline}</p>

            <ul className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
              <li className="flex items-center gap-1.5">
                <MapPin className="size-4 shrink-0" aria-hidden />
                <span>{user.city}</span>
              </li>
              {company && (
                <li className="flex items-center gap-2">
                  <span aria-hidden>
                    <Avatar name={company} hue={hue} size="xs" shape="org" />
                  </span>
                  <span className="font-medium text-ink">{company}</span>
                </li>
              )}
            </ul>

            {(user.openToWork || user.hiring || user.birthdayToday) && (
              <ul className="mt-3 flex flex-wrap gap-2" aria-label="Status">
                {user.openToWork && (
                  <li className="inline-flex items-center gap-1.5 rounded-full border border-work bg-work-soft px-3 py-1 text-sm font-medium text-work-text">
                    <Briefcase className="size-4" aria-hidden />
                    {profile.gender === "f" ? "Otwarta na pracę" : "Otwarty na pracę"}
                  </li>
                )}
                {user.hiring && (
                  <li className="inline-flex items-center gap-1.5 rounded-full border border-work bg-work-soft px-3 py-1 text-sm font-medium text-work-text">
                    <Megaphone className="size-4" aria-hidden />
                    Rekrutuje do zespołu
                  </li>
                )}
                {user.birthdayToday && (
                  <li className="inline-flex items-center gap-1.5 rounded-full border border-life bg-life-soft px-3 py-1 text-sm font-medium text-life-text">
                    <Cake className="size-4" aria-hidden />
                    Ma dziś urodziny
                  </li>
                )}
              </ul>
            )}
          </div>

          <dl className="flex gap-8" aria-label="Sieć">
            <Count value={profile.friendsCount} label="Znajomi" dot="bg-life" />
            <Count value={profile.contactsCount} label="Kontakty" dot="bg-work" />
          </dl>
        </div>

        {!isMe && (
          <div className="mt-5 border-t border-line pt-4">
            <MutualLine user={user} mutual={mutual} />
          </div>
        )}
      </div>
    </Panel>
  );
}
