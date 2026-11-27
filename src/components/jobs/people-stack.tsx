import { Avatar } from "@/components/ui/avatar";
import type { KnownPerson } from "@/lib/jobs-data";
import { peopleSentence } from "./format";

/** Overlapping avatars plus "Tomasz i Ewa pracują tutaj". */
export function PeopleStack({
  people,
  className = "",
}: {
  people: KnownPerson[];
  className?: string;
}) {
  if (people.length === 0) {
    return (
      <p className={`text-[13px] text-muted ${className}`}>Nie znasz tu jeszcze nikogo</p>
    );
  }

  return (
    <p className={`flex min-w-0 items-center gap-2 text-[13px] ${className}`}>
      <span aria-hidden className="flex shrink-0 -space-x-1.5">
        {people.slice(0, 3).map((person) => (
          <Avatar
            key={person.handle}
            name={person.name}
            hue={person.hue}
            size="xs"
            className="rounded-full ring-2 ring-surface"
          />
        ))}
      </span>
      <span className="min-w-0 font-medium text-ink">{peopleSentence(people)}</span>
    </p>
  );
}
