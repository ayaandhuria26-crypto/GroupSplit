import { shortNames } from "@/middle/tasks/names";
import type { JoinedMember, PersonLoad } from "@/middle/tasks/types";
import { evenSplitText, pointsText } from "@/middle/tasks/workload";
import { Roll } from "@/frontend/shared/motion/Roll";
import { splitBar } from "@/frontend/shared/motion/splitBar";
import { initials, personClass } from "@/frontend/shared/people";

// One bar for the whole project, cut into how much each person has taken on.
// The list under it has every number, so nobody has to read the bar.
export function WorkSplit({ loads, members, viewerId }: { loads: PersonLoad[]; members: JoinedMember[]; viewerId: string }) {
  const total = loads.reduce((sum, load) => sum + load.points, 0);
  if (total === 0) return null;

  const shortName = new Map(shortNames(members, viewerId).map((member) => [member.userId, member.name]));
  const people = loads.map((load) => ({
    ...load,
    label: load.userId === viewerId ? "You" : (shortName.get(load.userId ?? "") ?? load.name),
    color: personClass(members.findIndex((member) => member.userId === load.userId)),
    // Work nobody has taken is an empty outline, not another person's colour.
    fill: load.userId === null ? "border-2 border-dashed border-input" : "bg-(--person) text-ink",
  }));

  const parts = splitBar(loads.map((load) => load.points));

  return (
    <section aria-labelledby="split-heading">
      <h3 id="split-heading" className="text-lg font-bold">
        Who&rsquo;s doing how much
      </h3>

      <div aria-hidden="true" className="split-bar isolate mt-3 h-8 text-xs font-bold">
        {people.map((person, index) => (
          <span
            key={person.userId ?? "nobody"}
            style={parts[index]}
            className={`${person.userId === null ? "split-rest" : "split-part"} ${person.color} ${person.fill}`}
          >
            <span className="@container block h-full">
              {/* Only what fits: initials first, then the percentage. */}
              <span className="hidden h-full items-center gap-1.5 px-1.5 @min-[2rem]:flex">
                {person.userId !== null && initials(person.name)}
                <span className="hidden @min-[4rem]:inline">
                  <Roll value={`${person.percent}%`} />
                </span>
              </span>
            </span>
          </span>
        ))}
      </div>

      <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-x-4 gap-y-1.5 text-sm">
        {people.map((person) => (
          <li key={person.userId ?? "nobody"} className={`flex min-w-0 items-center gap-2 ${person.color}`}>
            <span aria-hidden="true" className={`h-3 w-3 shrink-0 rounded-sm ${person.fill}`} />
            <span className="truncate font-semibold">{person.label}</span>
            <span className="shrink-0 text-muted">
              <Roll value={pointsText(person.points)} />
              <span className="sr-only">, {person.percent} percent</span>
            </span>
          </li>
        ))}
      </ul>

      {members.length > 1 && <p className="mt-2 text-sm text-muted">{evenSplitText(total, members.length)}</p>}
    </section>
  );
}
