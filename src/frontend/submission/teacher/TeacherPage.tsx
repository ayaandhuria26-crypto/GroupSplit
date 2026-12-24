import type { TeacherPageData } from "@/middle/submission/teacherLink";
import { ReportBody } from "@/frontend/report/ReportBody";
import { CheckIcon } from "@/frontend/shared/icons";
import { textLink } from "@/frontend/shared/styles";
import { GroupAnswers } from "./GroupAnswers";
import { PrintButton } from "./PrintButton";
import { TeacherFiles } from "./TeacherFiles";
import { TeacherShell } from "./TeacherShell";
import { turnedInText } from "./turnedInText";
import { WorkDays } from "./WorkDays";

// What a group turned in, for their teacher: what is still open first, then the
// report, and the files and the days after that.
export function TeacherPage({ page, downloadFailed }: { page: TeacherPageData; downloadFailed: boolean }) {
  const { projectName, className, turnedInAt, dueDate, viewer } = page;

  return (
    <TeacherShell
      title={projectName}
      lead={
        <>
          {className && <span className="block font-semibold break-words text-band-foreground">{className}</span>}
          {turnedInText(turnedInAt, dueDate)}
        </>
      }
      actions={<PrintButton />}
    >
      <div className="grid grid-cols-1 gap-16 print:block print:[&>*+*]:mt-10">
        <div className="grid grid-cols-1 gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
          <div className="grid max-w-2xl gap-3">
            <p className="text-lg">
              GroupSplit followed this group&rsquo;s Google Docs and Slides to see who wrote what, and suggests how much of
              the work each person did. It&rsquo;s only a suggestion:{" "}
              {viewer === "teacher" ? "you decide" : "the teacher decides"} what it means for a grade.
            </p>
            <WhoSeesWhat page={page} />
          </div>
          <LeftOpen texts={page.leftOpen} />
        </div>

        <ReportBody view={page.report} afterShares={<GroupAnswers input={page.answers} />} />
        <TeacherFiles files={page.files} downloadFailed={downloadFailed} />
        {page.files.length > 0 && <WorkDays timeline={page.timeline} />}

        <div className="print:hidden">
          <PrintButton />
          <p className="mt-3 text-sm text-muted">To keep a copy, pick &ldquo;Save as PDF&rdquo; where you choose the printer.</p>
        </div>
      </div>
    </TeacherShell>
  );
}

function LeftOpen({ texts }: { texts: string[] }) {
  if (texts.length === 0) {
    return (
      <p className="flex items-start gap-2 font-medium text-good">
        <CheckIcon className="mt-0.5 h-5 w-5" />
        Nothing was left open when it was turned in.
      </p>
    );
  }
  return (
    <section aria-labelledby="open-heading" className="rounded-xl bg-highlight p-5">
      <h2 id="open-heading" className="text-lg font-bold">
        Still open when it was turned in
      </h2>
      <ul className="mt-2 grid grid-cols-1 gap-2 break-words">
        {texts.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
    </section>
  );
}

// The link alone never shows what was private in the group, and says how the
// teacher gets to see it.
function WhoSeesWhat({ page: { viewer, isDemo, signIn } }: { page: TeacherPageData }) {
  if (viewer === "teacher" && isDemo) {
    return (
      <p className="text-muted">
        This is what the teacher sees. Everyone in this project is made up. Someone who only has the link doesn&rsquo;t see
        each person&rsquo;s numbers and days.
      </p>
    );
  }
  if (viewer === "teacher") {
    return (
      <>
        <form action="/auth/signout" method="post" className="text-muted print:hidden">
          You&rsquo;re signed in as the teacher, so you also see each person&rsquo;s numbers and days. The link alone
          doesn&rsquo;t show those.{" "}
          <button type="submit" className={`${textLink} cursor-pointer text-foreground`}>
            Sign out
          </button>
        </form>
        <p className="hidden text-muted print:block">
          This is the teacher&rsquo;s copy. It has numbers about each person that the rest of the group doesn&rsquo;t see.
        </p>
      </>
    );
  }
  if (!signIn) return null;
  return (
    <p className="text-muted print:hidden">
      Are you the teacher?{" "}
      {signIn.otherAccount && "You’re signed in with another address than the one the group typed in. "}
      <a href={signIn.href} className={`${textLink} text-foreground`}>
        {signIn.otherAccount ? "Switch accounts" : "Sign in with your school address"}
      </a>{" "}
      to see each person&rsquo;s numbers and days too.
    </p>
  );
}
