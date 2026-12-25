import type { GroupPerson } from "@/middle/projects/overview/groupPeople";
import type { Status } from "@/middle/status/view";
import { Avatar } from "@/frontend/shared/Avatar";
import { sectionHeading } from "@/frontend/shared/styles";
import { statusText } from "@/frontend/status/statusText";

// Everyone in the group with the task points they have taken on. The longest
// bar belongs to the person with the most points.
export function GroupPoints({
  people,
  statuses,
  colorOf,
}: {
  people: GroupPerson[];
  statuses: Status[];
  colorOf: (userId: string | null) => string;
}) {
  const most = Math.max(...people.map((person) => person.points));
  const statusOf = (person: GroupPerson) => statuses.find(({ userId }) => userId === person.userId);

  return (
    <section aria-labelledby="group-heading">
      <h2 id="group-heading" className={sectionHeading}>
        The group
      </h2>
      {most > 0 && (
        <p className="mt-2 text-sm text-muted">
          Points of the tasks each person has taken on: small 1, medium 2, large 3. This is not a contribution score.
        </p>
      )}
      <ul className="mt-5 grid grid-cols-1 gap-5">
        {people.map((person) => (
          <li key={person.id} className={`flex gap-3 ${colorOf(person.userId)}`}>
            <Avatar name={person.name} color={colorOf(person.userId)} />
            <div className="min-w-0 flex-1">
              <p className="flex items-baseline gap-1.5">
                <span className="truncate font-semibold">{person.name}</span>
                {person.isViewer && <span className="shrink-0 text-muted">(you)</span>}
                {person.startedProject && <span className="ml-auto shrink-0 text-sm text-muted">Started it</span>}
              </p>
              {person.points > 0 && <PointsBar person={person} most={most} />}
              <p className="mt-1 text-sm text-muted">{note(person)}</p>
              <StatusLine status={statusOf(person)} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function StatusLine({ status }: { status: Status | undefined }) {
  return status && <p className="mt-1 text-sm font-semibold break-words">{statusText(status)}</p>;
}

// Solid for finished tasks, light for the rest.
function PointsBar({ person, most }: { person: GroupPerson; most: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: `${(person.points / most) * 100}%` }}
      className="mt-1.5 block h-3 overflow-hidden rounded-sm bg-(--person)/30"
    >
      <span
        style={{ width: `${(person.donePoints / person.points) * 100}%` }}
        className="split-view block h-full bg-(--person)"
      />
    </span>
  );
}

function note(person: GroupPerson): string {
  if (person.standing === "invited") return "Not joined yet";
  if (person.points === 0) return "No tasks taken on yet";
  return `${person.donePoints} of ${person.points} ${person.points === 1 ? "point" : "points"} done`;
}
