import type { SubmitPageData } from "@/middle/submission/page";
import { ProjectShell } from "@/frontend/projects/ProjectShell";
import { Notice } from "@/frontend/shared/Notice";
import { Checklist } from "./Checklist";
import { formatMoment } from "./moment";
import { StateHeading } from "./StateHeading";
import { TurnedIn } from "./TurnedIn";
import { TurnInForm } from "./TurnInForm";

const HEADINGS: Record<SubmitPageData["status"], string> = {
  open: "Turn in your project",
  "turned in": "Your project is turned in",
  closed: "This project is archived",
};

export function SubmitPage({ data }: { data: SubmitPageData }) {
  return (
    <ProjectShell id={data.projectId} name={data.projectName} current="submit">
      <StateHeading text={HEADINGS[data.status]} groupSize={data.status === "turned in" ? data.groupSize : 0} />

      {data.status === "open" && (
        <>
          {data.takenBackAt && (
            <div className="mt-6 max-w-3xl">
              <Notice tone="info">
                Your group took this project back on {formatMoment(data.takenBackAt)}. Your teacher&rsquo;s link is still
                the same, but there is nothing behind it until you turn in again.
              </Notice>
            </div>
          )}
          <div className="mt-8 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
            <Checklist items={data.checklist} />
            <TurnInForm projectId={data.projectId} teacherEmail={data.teacherEmail} />
          </div>
        </>
      )}
      {data.status === "turned in" && <TurnedIn data={data} />}
      {data.status === "closed" && (
        <p className="mt-3 text-lg">It was never turned in, and nothing in it can change anymore.</p>
      )}
    </ProjectShell>
  );
}
