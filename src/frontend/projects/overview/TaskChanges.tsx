import type { TaskChange } from "@/middle/projects/overview/taskChanges";
import { formatDueDate } from "@/frontend/shared/formatDate";
import { sectionHeading, textLink } from "@/frontend/shared/styles";

const SHOWN = 3;

// Who took, passed on, reopened or deleted which task, so nobody has to argue
// about it later. The day is as exact as it gets.
export function TaskChanges({ changes }: { changes: TaskChange[] | null }) {
  if (changes?.length === 0) return null;
  const older = changes?.slice(SHOWN) ?? [];

  return (
    <section aria-labelledby="changes-heading">
      <h2 id="changes-heading" className={sectionHeading}>
        Changes to who does what
      </h2>
      {changes ? (
        <ChangeList changes={changes.slice(0, SHOWN)} />
      ) : (
        <p className="mt-3 text-muted">This list couldn&rsquo;t be loaded. Refresh the page to try again.</p>
      )}
      {older.length > 0 && (
        <details className="mt-2">
          <summary className={`${textLink} w-fit py-2.5`}>
            {older.length} older {older.length === 1 ? "change" : "changes"}
          </summary>
          <ChangeList changes={older} />
        </details>
      )}
    </section>
  );
}

function ChangeList({ changes }: { changes: TaskChange[] }) {
  return (
    <ul className="mt-3 grid grid-cols-1 gap-3">
      {changes.map((change) => (
        <li key={change.id}>
          <p className="break-words">{change.text}</p>
          <p className="text-sm text-muted">{formatDueDate(change.day)}</p>
        </li>
      ))}
    </ul>
  );
}
