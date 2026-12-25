import Link from "next/link";
import type { ReportPageData } from "@/middle/report/page";
import { ProjectShell } from "@/frontend/projects/ProjectShell";
import { formatDay } from "@/frontend/shared/formatDate";
import { Notice } from "@/frontend/shared/Notice";
import { primaryButton, secondaryButton } from "@/frontend/shared/styles";
import { DemoGuide } from "./DemoGuide";
import { ConfirmReport } from "./input/ConfirmReport";
import { RatingForm } from "./input/RatingForm";
import { ReportComments } from "./input/ReportComments";
import { ReportBody } from "./ReportBody";
import { hasShares } from "./sentences";

// The report for somebody in the group. What they can say about it comes right
// after the shares, before the text and the numbers behind them.
export function ReportPage({ data }: { data: ReportPageData }) {
  const { projectId, projectName, turnedInAt, deduction, view, input } = data;
  const hasNothing = view !== null && !hasShares(view);

  const ownPart = (
    <div className="grid grid-cols-1 gap-12 print:block">
      {hasNothing && input.isOpen && <FirstSteps projectId={projectId} />}
      <OwnPart input={input} hasText={view !== null && view.files.length > 0} />
    </div>
  );

  return (
    <ProjectShell id={projectId} name={projectName} current="report">
      <DemoGuide projectId={projectId} isOpen={input.isOpen} />
      {turnedInAt && (
        <div className="mb-8 grid gap-3">
          <Notice tone="info">
            Your group turned this project in on {formatDay(new Date(turnedInAt))}. This is the report that went with it, so
            it doesn&rsquo;t change anymore.
          </Notice>
          {deduction !== null && (
            <Notice tone="info">
              Your teacher decided to use the suggested deduction for you: {deduction}% off the grade of this project. Only
              the two of you can see this. If you think it&rsquo;s wrong, talk to them.
            </Notice>
          )}
        </div>
      )}
      {view ? (
        <ReportBody view={view} afterShares={ownPart} isOpen={input.isOpen} />
      ) : (
        <>
          <h2 className="display text-3xl sm:text-4xl">Who did what</h2>
          <p role="alert" className="mt-3 max-w-2xl text-lg">
            The report can&rsquo;t be worked out right now. Nothing is lost: everything your group did is still saved. Open
            this page again in a few minutes.
          </p>
          <div className="mt-14">{ownPart}</div>
        </>
      )}
    </ProjectShell>
  );
}

function FirstSteps({ projectId }: { projectId: string }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row print:hidden">
      <Link href={`/projects/${projectId}/files`} className={primaryButton}>
        Link a Doc or Slides
      </Link>
      <Link href={`/projects/${projectId}/tasks`} className={secondaryButton}>
        Go to the tasks
      </Link>
    </div>
  );
}

// On a phone it's one column in this order. On wide screens the group's answers
// stand next to the rest.
function OwnPart({ input, hasText }: { input: ReportPageData["input"]; hasText: boolean }) {
  return (
    <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start print:block print:[&>*+*]:mt-8">
      <RatingForm input={input} />
      <div className="empty:hidden lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <ConfirmReport input={input} hasText={hasText} />
      </div>
      <ReportComments input={input} />
    </div>
  );
}
