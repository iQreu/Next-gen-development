import Link from "next/link";
import type { Group } from "@/lib/types";
import { getUser, ME } from "@/lib/data";
import { formatCount, plural, type GroupDetails } from "@/lib/groups-data";
import { Avatar } from "@/components/ui/avatar";
import { Panel, PanelHeader } from "@/components/ui/panel";

export function GroupAbout({ group, details }: { group: Group; details: GroupDetails }) {
  return (
    <Panel aria-labelledby="group-about-title">
      <PanelHeader title={<span id="group-about-title">O grupie</span>} />
      <div className="flex flex-col gap-4 px-4 pb-4">
        <p className="text-sm">{group.description}</p>
        {details.rules.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold">Zasady</h3>
            <ol className="mt-2 flex flex-col gap-2">
              {details.rules.map((rule, index) => (
                <li key={rule} className="flex gap-2.5 text-sm">
                  <span
                    aria-hidden
                    className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-semibold text-muted"
                  >
                    {index + 1}
                  </span>
                  <span>{rule}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </Panel>
  );
}

export function GroupMembers({ group, details }: { group: Group; details: GroupDetails }) {
  const people = details.memberHandles.filter((handle) => handle !== ME).map(getUser);
  const others = Math.max(group.members - details.memberHandles.length, 0);

  return (
    <Panel aria-labelledby="group-members-title">
      <PanelHeader title={<span id="group-members-title">Członkowie</span>} />
      <ul className="flex flex-col px-2">
        {people.map((user) => (
          <li key={user.handle}>
            <Link
              href={`/profil/${user.handle}`}
              className="flex items-center gap-3 rounded-control p-2 hover:bg-surface-2"
            >
              <Avatar name={user.name} hue={user.hue} size="md" online={user.online} />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2">
                  <span className="text-sm font-semibold">{user.name}</span>
                  {details.admins.includes(user.handle) && (
                    <span className="rounded-full bg-accent-soft px-2 text-xs leading-5 font-medium text-accent-text">
                      Prowadzi grupę
                    </span>
                  )}
                </span>
                <span className="block truncate text-[13px] text-muted">{user.headline}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {others > 0 && (
        <p className="px-4 pt-1 pb-4 text-[13px] text-muted">
          I jeszcze {formatCount(others)}{" "}
          {others >= 1000 ? "osób" : plural(others, "osoba", "osoby", "osób")}
        </p>
      )}
    </Panel>
  );
}
