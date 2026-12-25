import Link from "next/link";
import type { ReactNode } from "react";
import { formatHour } from "@/middle/meetings/hours";
import { meetPath, type Meetings } from "@/middle/meetings/view";
import type { Status } from "@/middle/status/view";
import { ArrowRightIcon, CalendarIcon } from "@/frontend/shared/icons";
import { sectionHeading } from "@/frontend/shared/styles";
import { StatusForm } from "@/frontend/status/StatusForm";

// The two quickest ways to ask the group for something.
export function AskGroup({
  projectId,
  meetings,
  groupSize,
  status,
}: {
  projectId: string;
  meetings: Meetings;
  groupSize: number;
  status: Status | null;
}) {
  const { title, detail } = meetingLine(meetings, groupSize);

  return (
    <section aria-labelledby="ask-heading">
      <h2 id="ask-heading" className={sectionHeading}>
        Meet, or ask for help
      </h2>
      <div className="mt-4 grid grid-cols-1 gap-2">
        <Link
          href={meetPath(projectId)}
          transitionTypes={["forward"]}
          className="group flex min-h-16 items-center gap-4 rounded-xl bg-surface p-4 sm:px-5"
        >
          <CalendarIcon className="h-6 w-6" />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold break-words group-hover:underline">{title}</span>
            <span className="block text-sm break-words text-muted">{detail}</span>
          </span>
          <ArrowRightIcon />
        </Link>
        <div className="rounded-xl bg-surface p-4 sm:px-5">
          <StatusForm projectId={projectId} status={status} />
        </div>
      </div>
    </section>
  );
}

function meetingLine({ open, planned }: Meetings, groupSize: number): { title: ReactNode; detail: string } {
  const [next] = planned;
  if (next) {
    return {
      // The day and the hour stay on one line.
      title: (
        <>
          You&rsquo;re meeting <span className="inline-block">{formatHour(next.picked)}</span>
        </>
      ),
      detail: next.topic,
    };
  }
  if (open) {
    return { title: "Your group is looking for a time", detail: `${open.answers.length} of ${groupSize} said when they’re free` };
  }
  return { title: "Find a time to meet", detail: "Everyone marks when they’re free, and you see what works." };
}
