import type { CheckInView } from "@/middle/checkins/view";
import { Avatar } from "@/frontend/shared/Avatar";
import { formatDueDate } from "@/frontend/shared/formatDate";
import { personClass } from "@/frontend/shared/people";
import { sectionHeading, textLink } from "@/frontend/shared/styles";

const SHOWN = 4;

export function CheckInList({ checkIns }: { checkIns: CheckInView[] }) {
  if (checkIns.length === 0) return null;
  const older = checkIns.slice(SHOWN);

  return (
    <section aria-labelledby="check-ins-heading">
      <h2 id="check-ins-heading" className={sectionHeading}>
        Check-ins
      </h2>
      <List checkIns={checkIns.slice(0, SHOWN)} />
      {older.length > 0 && (
        <details className="mt-2">
          <summary className={`${textLink} w-fit py-2.5`}>{older.length} older</summary>
          <List checkIns={older} />
        </details>
      )}
    </section>
  );
}

function List({ checkIns }: { checkIns: CheckInView[] }) {
  return (
    <ul className="mt-4 grid grid-cols-1 gap-5">
      {checkIns.map(({ id, name, isViewer, index, day, did, blockers }) => (
        <li key={id} className="flex gap-3">
          <Avatar name={name} color={personClass(index)} />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-semibold break-words">{isViewer ? "You" : name}</span>
              <time dateTime={day} className="text-sm text-muted">
                {formatDueDate(day)}
              </time>
            </p>
            <p className="mt-0.5 break-words whitespace-pre-line">{did}</p>
            {blockers && (
              <p className="mt-1 break-words whitespace-pre-line">
                <span className="font-semibold">Blocked by:</span> {blockers}
              </p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
