import { formatHour } from "@/middle/meetings/hours";
import type { MeetPageData } from "@/middle/meetings/load";
import { meetPath } from "@/middle/meetings/view";
import { ProjectShell } from "@/frontend/projects/ProjectShell";
import { secondaryButton } from "@/frontend/shared/styles";
import { AskToMeet } from "./AskToMeet";
import { BestHours } from "./BestHours";
import { CancelMeeting } from "./CancelMeeting";
import { FreeHours } from "./FreeHours";

export function MeetPage({ data }: { data: MeetPageData }) {
  const { project, viewerId, planned, open, tomorrow } = data;
  const isActive = project.status === "active";
  const mayCancel = (createdBy: string | null) => isActive && (createdBy === viewerId || project.creatorId === viewerId);

  return (
    <ProjectShell id={project.id} name={project.name} current="overview">
      {planned.map(({ id, picked, topic, createdBy }) => (
        <section key={id} aria-labelledby={`meeting-${id}`} className="mb-12 rounded-xl bg-highlight p-5 sm:p-8">
          <p className="font-semibold">You&rsquo;re meeting</p>
          <h2 id={`meeting-${id}`} className="display mt-1 text-3xl sm:text-4xl">
            {formatHour(picked)}
          </h2>
          <p className="mt-2 text-lg break-words">{topic}</p>
          <div className="mt-5 flex flex-col items-start gap-3">
            <a href={`${meetPath(project.id)}/${id}/calendar`} className={secondaryButton}>
              Add to my calendar
            </a>
            {mayCancel(createdBy) && <CancelMeeting projectId={project.id} meetingId={id} label="Cancel the meeting" />}
          </div>
        </section>
      ))}

      {open && isActive && (
        <>
          <h2 className="display text-3xl sm:text-4xl">When are you free?</h2>
          <p className="mt-2 max-w-2xl text-lg break-words text-muted">
            For &ldquo;{open.topic}&rdquo;. Mark every hour that works for you, in Eastern time.
          </p>
          <div className="mt-8 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
            <FreeHours key={open.id} projectId={project.id} meeting={open} members={project.members} viewerId={viewerId} />
            <div className="grid grid-cols-1 gap-8">
              <BestHours projectId={project.id} meeting={open} members={project.members} viewerId={viewerId} />
              {mayCancel(open.createdBy) && (
                <CancelMeeting projectId={project.id} meetingId={open.id} label="Stop looking for a time" />
              )}
            </div>
          </div>
        </>
      )}

      {!open && isActive && <AskToMeet projectId={project.id} tomorrow={tomorrow} isAnother={planned.length > 0} />}
      {!isActive && planned.length === 0 && <p className="text-lg text-muted">There is no meeting planned.</p>}
    </ProjectShell>
  );
}
