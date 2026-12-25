import { allowBackInAction, removePersonAction } from "@/middle/projects/settings/actions";
import type { ProjectSettings, SettingsPerson } from "@/middle/projects/settings/buildSettings";
import { Avatar } from "@/frontend/shared/Avatar";
import { formatDay } from "@/frontend/shared/formatDate";
import { personClass } from "@/frontend/shared/people";
import { SubmitButton } from "@/frontend/shared/SubmitButton";
import { dangerButton, smallButton } from "@/frontend/shared/styles";
import { comingBack, goodbyeEffects } from "./goodbyeEffects";

export function PeopleList({ settings }: { settings: ProjectSettings }) {
  const { id, status, people, removed, viewerStartedIt } = settings;

  return (
    <>
      <ul className="grid grid-cols-1 gap-2">
        {people.map((person, index) => (
          <li key={person.userId}>
            {viewerStartedIt && !person.isViewer ? (
              <details className="group/person rounded-xl bg-surface">
                <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-2 [&::-webkit-details-marker]:hidden">
                  <PersonLine person={person} color={personClass(index)} />
                  <span className="ml-auto shrink-0 rounded-lg bg-background px-4 py-2 text-sm font-semibold">
                    <span className="group-open/person:hidden">Remove</span>
                    <span className="hidden group-open/person:inline">Never mind</span>
                  </span>
                </summary>
                <div className="px-4 pt-2 pb-5">
                  <ul className="grid gap-2">
                    {goodbyeEffects(person, "they", status).map((effect) => (
                      <li key={effect}>{effect}</li>
                    ))}
                    <li>{comingBack("they", status)}</li>
                  </ul>
                  <form action={removePersonAction} className="mt-4">
                    <input type="hidden" name="projectId" value={id} />
                    <input type="hidden" name="userId" value={person.userId} />
                    <SubmitButton pendingText="Removing…" className={`${dangerButton} max-w-full`}>
                      <span className="truncate">Remove {person.name}</span>
                    </SubmitButton>
                  </form>
                </div>
              </details>
            ) : (
              <div className="flex min-h-16 items-center gap-3 rounded-xl bg-surface px-4 py-2">
                <PersonLine person={person} color={personClass(index)} />
              </div>
            )}
          </li>
        ))}
      </ul>

      {removed.length > 0 && (
        <>
          <h3 className="mt-8 font-bold">Removed</h3>
          <ul className="mt-2 grid grid-cols-1 gap-2">
            {removed.map((person) => (
              <li key={person.userId} className="flex min-h-14 items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{person.name}</p>
                  <p className="text-sm text-muted">Removed {formatDay(new Date(person.removedAt))}</p>
                </div>
                <form action={allowBackInAction} className="shrink-0">
                  <input type="hidden" name="projectId" value={id} />
                  <input type="hidden" name="userId" value={person.userId} />
                  <SubmitButton pendingText="One moment…" className={smallButton} label={`Let back in: ${person.name}`}>
                    Let back in
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function PersonLine({ person, color }: { person: SettingsPerson; color: string }) {
  return (
    <>
      <Avatar name={person.name} color={color} />
      <span className="min-w-0">
        <span className="flex gap-1.5">
          <span className="truncate font-semibold">{person.name}</span>
          {person.isViewer && <span className="shrink-0 text-muted">(you)</span>}
        </span>
        {person.startedProject && <span className="block text-sm text-muted">Started this project</span>}
      </span>
    </>
  );
}
