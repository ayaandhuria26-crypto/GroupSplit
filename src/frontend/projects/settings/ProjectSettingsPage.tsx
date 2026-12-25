import { closedProjectMessage } from "@/middle/projects/closed";
import type { ProjectSettings } from "@/middle/projects/settings/buildSettings";
import type { ProjectSettingsData } from "@/middle/projects/settings/load";
import { leaveProjectAction, newInviteCodeAction } from "@/middle/projects/settings/actions";
import type { ProjectStatus } from "@/middle/projects/types";
import { ClassSection } from "@/frontend/classes/ClassSection";
import { DaysOffSection } from "@/frontend/daysOff/DaysOffSection";
import { formatDueDate } from "@/frontend/shared/formatDate";
import { Notice } from "@/frontend/shared/Notice";
import { personClass } from "@/frontend/shared/people";
import { SettingsSection } from "@/frontend/shared/SettingsSection";
import { SubmitButton } from "@/frontend/shared/SubmitButton";
import { dangerButton } from "@/frontend/shared/styles";
import { CopyButton } from "../CopyButton";
import { ProjectShell } from "../ProjectShell";
import { AskFirst } from "./AskFirst";
import { DeleteProjectForm } from "./DeleteProjectForm";
import { DetailsForm } from "./DetailsForm";
import { PeopleList } from "./PeopleList";
import { comingBack, goodbyeEffects } from "./goodbyeEffects";

export function ProjectSettingsPage({
  settings,
  done,
  error,
}: {
  settings: ProjectSettingsData;
  done: string | null;
  error: string | null;
}) {
  const { id, status, people, viewerStartedIt, viewerIsLast, schoolClass, daysOff } = settings;
  const canEdit = viewerStartedIt && status === "active";
  const viewer = people.find((person) => person.isViewer);
  const color = personClass(people.findIndex((person) => person.isViewer));

  return (
    <ProjectShell id={id} name={settings.name} current="settings">
      {(done || error) && (
        <div className="mb-8 max-w-2xl">
          {error ? <Notice tone="error">{error}</Notice> : <Notice tone="success">{done}</Notice>}
        </div>
      )}

      <div>
        <SettingsSection id="details" title="Details">
          {canEdit ? <DetailsForm settings={settings} color={color} inClass={schoolClass !== null} /> : <Details settings={settings} />}
        </SettingsSection>

        <SettingsSection id="people" title="People">
          <PeopleList settings={settings} />
        </SettingsSection>

        {(canEdit || schoolClass) && (
          <SettingsSection id="class" title="Class">
            <ClassSection projectId={id} schoolClass={schoolClass} canEdit={canEdit} />
          </SettingsSection>
        )}

        {(status === "active" || daysOff.length > 0) && (
          <SettingsSection id="days-off" title="Days off">
            <DaysOffSection projectId={id} daysOff={daysOff} isOpen={status === "active"} hasTeacher={schoolClass !== null} />
          </SettingsSection>
        )}

        {canEdit && (
          <SettingsSection id="invite-code" title="Invite code">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <p className="display text-3xl tracking-wide">{settings.inviteCode}</p>
              <CopyButton value={settings.inviteCode} label="Copy code" />
            </div>
            <p className="mt-4 text-muted">
              Anyone with this code or its link can join. If it got to someone who shouldn&rsquo;t have it, get a new one.
            </p>
            <div className="mt-4">
              <AskFirst label="Get a new code">
                <p>
                  The old code and its link stop working right away. Everyone already in the project stays in it, and
                  you&rsquo;ll need to send the new code to anyone who hasn&rsquo;t joined yet.
                </p>
                <form action={newInviteCodeAction} className="mt-4">
                  <input type="hidden" name="projectId" value={id} />
                  <SubmitButton pendingText="Getting a new code…" className={dangerButton}>
                    Replace the old code
                  </SubmitButton>
                </form>
              </AskFirst>
            </div>
          </SettingsSection>
        )}

        {viewer && !viewerIsLast && (
          <SettingsSection id="leave" title="Leave">
            <AskFirst label="Leave this project">
              <ul className="grid gap-2">
                {goodbyeEffects(viewer, "you", status).map((effect) => (
                  <li key={effect}>{effect}</li>
                ))}
                {viewerStartedIt && (
                  <li>
                    You started this project. While you&rsquo;re out of it, nobody can change its details, remove people or
                    delete it.
                  </li>
                )}
                <li>{comingBack("you", status)}</li>
              </ul>
              <form action={leaveProjectAction} className="mt-4">
                <input type="hidden" name="projectId" value={id} />
                <SubmitButton pendingText="Leaving…" className={dangerButton}>
                  Leave this project
                </SubmitButton>
              </form>
            </AskFirst>
          </SettingsSection>
        )}

        {(viewerStartedIt || viewerIsLast) && (
          <SettingsSection id="delete" title="Delete">
            <AskFirst label="Delete this project">
              <DeleteProjectForm settings={settings} />
            </AskFirst>
          </SettingsSection>
        )}
      </div>
    </ProjectShell>
  );
}

// What everyone sees instead of the form when they can't change these.
function Details({ settings }: { settings: ProjectSettings }) {
  const { name, className, dueDate, status, starterName } = settings;
  return (
    <>
      <dl className="grid gap-4">
        <Detail label="Project name" value={name} />
        <Detail label="Class" value={className ?? "Not set"} />
        <Detail label="Due date" value={dueDate ? formatDueDate(dueDate) : "Not set"} />
      </dl>
      <p className="mt-6 text-muted">{whyFixed(status, starterName)}</p>
    </>
  );
}

function whyFixed(status: ProjectStatus, starterName: string | null): string {
  if (status !== "active") return closedProjectMessage(status, "details");
  return starterName
    ? `${starterName} started this project, so only they can change these.`
    : "The person who started this project has left, so these can’t be changed.";
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-lg font-semibold break-words">{value}</dd>
    </div>
  );
}
