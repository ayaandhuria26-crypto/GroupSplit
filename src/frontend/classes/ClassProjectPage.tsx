import { classPath } from "@/middle/classes/address";
import type { ClassProjectData } from "@/middle/classes/load";
import { ReportBody } from "@/frontend/report/ReportBody";
import { AppShell, PageTitle } from "@/frontend/shared/AppShell";
import { formatDueDate } from "@/frontend/shared/formatDate";
import { Notice } from "@/frontend/shared/Notice";
import { OutsideWork, TeacherActions, TurnedInWork } from "@/frontend/submission/teacher/TeacherPage";
import { turnedInText } from "@/frontend/submission/teacher/turnedInText";
import { DaysOff } from "./DaysOff";
import { Deductions } from "./Deductions";
import { RemoveProject } from "./RemoveProject";

// One group, for its teacher: what they have so far, or what they turned in.
export function ClassProjectPage({ data }: { data: ClassProjectData }) {
  const { classId, className, projectId, projectName, dueDate, done, total, daysOff, work } = data;
  const ids = { classId, projectId };

  return (
    <AppShell
      band={
        <PageTitle
          title={projectName}
          lead={
            work.state === "turned_in"
              ? turnedInText(work.page.turnedInAt, dueDate)
              : `${dueDate ? `Due ${formatDueDate(dueDate)}. ` : ""}${total === 0 ? "No tasks yet." : `${done} of ${total} tasks done.`}`
          }
          back={{ href: classPath(classId), label: className }}
          actions={work.state === "turned_in" && <TeacherActions hasFiles={work.page.files.length > 0} />}
        />
      }
    >
      {work.state === "turned_in" ? (
        <>
          <TurnedInWork page={work.page} decisions={<Deductions {...ids} deductions={work.deductions} />} />
          {daysOff.length > 0 && (
            <div className="mt-16">
              <DaysOff {...ids} daysOff={daysOff} isOpen={false} />
            </div>
          )}
        </>
      ) : (
        <div className="grid grid-cols-1 gap-16">
          <Notice tone="info">This group hasn&rsquo;t turned the project in, so everything here can still change.</Notice>
          {daysOff.length > 0 && <DaysOff {...ids} daysOff={daysOff} isOpen />}
          {work.view ? (
            <ReportBody view={work.view} isOpen />
          ) : (
            <p role="alert" className="max-w-2xl text-lg">
              The report can&rsquo;t be worked out right now. Nothing is lost. Open this page again in a few minutes.
            </p>
          )}
          <OutsideWork uploads={work.uploads} />
          <RemoveProject {...ids} />
        </div>
      )}
    </AppShell>
  );
}
