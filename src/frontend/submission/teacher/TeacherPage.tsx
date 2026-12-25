import type { ReactNode } from "react";
import type { TeacherPageData } from "@/middle/submission/teacherLink";
import type { UploadView } from "@/middle/uploads/view";
import { ReportBody } from "@/frontend/report/ReportBody";
import { CheckIcon } from "@/frontend/shared/icons";
import { SignOutForm } from "@/frontend/shared/SignOutForm";
import { secondaryButton, sectionHeading, textLink } from "@/frontend/shared/styles";
import { UploadList } from "@/frontend/uploads/UploadList";
import { AskThem } from "./AskThem";
import { GroupAnswers } from "./GroupAnswers";
import { PrintButton } from "./PrintButton";
import { TeacherFiles } from "./TeacherFiles";
import { TeacherShell } from "./TeacherShell";
import { turnedInText } from "./turnedInText";
import { WorkDays } from "./WorkDays";

// What a group turned in, for their teacher: who did what, what was still open,
// what the group says about it and the files. How it was worked out comes last,
// for whoever wants to know.
export function TeacherPage({ page, downloadFailed }: { page: TeacherPageData; downloadFailed: boolean }) {
  const { projectName, className, turnedInAt, dueDate } = page;

  return (
    <TeacherShell
      title={projectName}
      lead={
        <>
          {className && <span className="block font-semibold break-words text-band-foreground">{className}</span>}
          {turnedInText(turnedInAt, dueDate)}
        </>
      }
      actions={<TeacherActions hasFiles={page.files.length > 0} />}
    >
      <TurnedInWork page={page} downloadFailed={downloadFailed}>
        <WhoSeesWhat page={page} />
      </TurnedInWork>
    </TeacherShell>
  );
}

// The buttons next to the title. Nobody prints from a phone first thing, so there
// that one is only at the end of the page.
export function TeacherActions({ hasFiles }: { hasFiles: boolean }) {
  return (
    <>
      {hasFiles && (
        <a href="#files" className={`${secondaryButton} print:hidden`}>
          Go to the files
        </a>
      )}
      <PrintButton className="max-sm:hidden" />
    </>
  );
}

// The work itself, on the teacher's link and in the teacher's class.
export function TurnedInWork({
  page,
  downloadFailed = false,
  decisions,
  children,
}: {
  page: TeacherPageData;
  downloadFailed?: boolean;
  // What the teacher does with it, after what the group says about it.
  decisions?: ReactNode;
  children?: ReactNode;
}) {
  const afterShares = (
    <div className="grid grid-cols-1 gap-14 print:block print:[&>*+*]:mt-8">
      <LeftOpen texts={page.leftOpen} />
      <GroupAnswers input={page.answers} />
      {decisions}
      {page.viewer === "teacher" && page.files.length > 0 && <AskThem people={page.report.people} files={page.report.files} />}
      <TeacherFiles files={page.files} downloadFailed={downloadFailed} />
      <OutsideWork uploads={page.uploads} />
    </div>
  );

  return (
    <div className="grid grid-cols-1 gap-12 print:block print:[&>*+*]:mt-10">
      <div className="grid grid-cols-1 gap-x-12 gap-y-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <p className="max-w-2xl sm:text-lg">
          GroupSplit followed this group&rsquo;s Google Docs and Slides to see who wrote what, and suggests how much of the
          work each person did. It&rsquo;s only a suggestion:{" "}
          {page.viewer === "teacher"
            ? "you decide what it means for a grade. If a number surprises you, ask the group first."
            : "the teacher decides what it means for a grade."}
        </p>
        <div className="empty:hidden">{children}</div>
      </div>

      <ReportBody view={page.report} afterShares={afterShares} />
      {page.files.length > 0 && <WorkDays timeline={page.timeline} />}

      <div className="print:hidden">
        <PrintButton />
        <p className="mt-3 text-sm text-muted">To keep a copy, pick &ldquo;Save as PDF&rdquo; where you choose the printer.</p>
      </div>
    </div>
  );
}

// Also for a group in the teacher's class that is still working.
export function OutsideWork({ uploads }: { uploads: UploadView[] }) {
  if (uploads.length === 0) return null;
  return (
    <section aria-labelledby="uploads-heading">
      <h2 id="uploads-heading" className={sectionHeading}>
        Work outside Google
      </h2>
      <p className="mt-2 max-w-2xl text-muted">
        Photos and files the group added themselves. They aren&rsquo;t part of anyone&rsquo;s percent.
      </p>
      <UploadList uploads={uploads} />
    </section>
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
    <section aria-labelledby="open-heading" className="max-w-2xl rounded-xl bg-highlight p-5">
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
        <SignOutForm className="text-muted print:hidden">
          You&rsquo;re signed in as the teacher, so you also see each person&rsquo;s numbers and days. The link alone
          doesn&rsquo;t show those.{" "}
          <button type="submit" className={`${textLink} cursor-pointer text-foreground`}>
            Sign out
          </button>
        </SignOutForm>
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
