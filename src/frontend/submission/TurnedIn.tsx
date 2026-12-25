import type { CSSProperties } from "react";
import type { TurnedInProject } from "@/middle/submission/page";
import { CopyButton } from "@/frontend/projects/CopyButton";
import { ShareButton } from "@/frontend/projects/invite/ShareButton";
import { GoogleDocsIcon, GoogleSlidesIcon } from "@/frontend/shared/brandIcons";
import { secondaryButton, sectionHeading, textLink } from "@/frontend/shared/styles";
import { formatMoment } from "./moment";
import { TakeBackForm } from "./TakeBackForm";

export function TurnedIn({ data }: { data: TurnedInProject & { projectId: string; projectName: string } }) {
  const { submittedBy, submittedAt, openChecks, teacherPath, takeBackUntil } = data;

  return (
    <>
      <p className="mt-3 text-lg break-words">
        {submittedBy ? `${submittedBy} turned it in` : "It was turned in"} on {formatMoment(submittedAt)}.
      </p>

      <div className="mt-8 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="grid grid-cols-1 gap-12">
          <TeacherLink data={data} />
          <SavedFiles files={data.files} />
          {openChecks.length > 0 && (
            <section aria-labelledby="open-heading">
              <h3 id="open-heading" className={sectionHeading}>
                Still open at that moment
              </h3>
              <p className="mt-2 text-muted">Your teacher sees this too.</p>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 marker:text-input">
                {openChecks.map((text) => (
                  <li key={text} className="break-words">
                    {text}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="grid grid-cols-1 gap-12">
          <section aria-labelledby="save-heading">
            <h3 id="save-heading" className={sectionHeading}>
              Save the report
            </h3>
            <p className="mt-2">
              Your class doesn&rsquo;t use links? Open the teacher&rsquo;s page, choose print, and save it as a PDF.
            </p>
            <a href={teacherPath} target="_blank" rel="noopener noreferrer" className={`${secondaryButton} mt-4`}>
              Save the report as a PDF
              <span className="sr-only"> (opens the teacher’s page)</span>
            </a>
          </section>

          <section aria-labelledby="take-back-heading">
            <h3 id="take-back-heading" className={sectionHeading}>
              Take it back
            </h3>
            {takeBackUntil ? (
              <>
                <p className="mt-2 mb-4">
                  Forgot something? Anyone in your group can take it back until {formatMoment(takeBackUntil)}.
                </p>
                <TakeBackForm projectId={data.projectId} />
              </>
            ) : (
              <p className="mt-2">This can&rsquo;t be taken back anymore.</p>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

// Right after turning in, this box is a folder: the files slide into it and it
// closes (transitions.css). After that the box covers them.
function TeacherLink({ data }: { data: TurnedInProject & { projectName: string } }) {
  const { teacherLink, teacherPath, teacherEmail, projectName } = data;
  const sheets = data.files.slice(0, 4);

  return (
    <section aria-labelledby="link-heading" className="relative isolate">
      <div aria-hidden="true" className="absolute inset-x-5 top-1 -z-1 print:hidden">
        {sheets.map(({ id, title }, index) => (
          <p
            key={id}
            // The one on top goes first.
            style={{ "--turn": sheets.length - 1 - index } as CSSProperties}
            className="goes-in absolute inset-x-0 h-14 truncate rounded-md border border-ink/15 bg-white px-3 pt-2 text-sm font-semibold text-ink"
          >
            {title}
          </p>
        ))}
      </div>

      <div className="closes rounded-xl bg-highlight p-5 sm:p-6">
        <h3 id="link-heading" className={sectionHeading}>
          Send this link to your teacher
        </h3>
        <p className="mt-2">It opens the report and the files, without an account. Nothing on it can be changed.</p>
        <p className="mt-4 font-semibold break-all select-all">{teacherLink}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <CopyButton value={teacherLink} label="Copy link" main />
          <ShareButton link={teacherLink} text={`Our group project “${projectName}”`} />
          <a
            href={teacherPath}
            target="_blank"
            rel="noopener noreferrer"
            className={`${textLink} inline-flex min-h-11 items-center sm:ml-3`}
          >
            See what they get
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
        <p className="mt-4 break-words">
          {teacherEmail ? (
            <>
              Whoever signs in as <strong>{teacherEmail}</strong> also sees each person&rsquo;s numbers and days. Is that
              address wrong? Take the project back and turn it in again.
            </>
          ) : (
            "You didn’t give your teacher’s address, so the link doesn’t show each person’s numbers and days."
          )}
        </p>
      </div>
    </section>
  );
}

function SavedFiles({ files }: { files: TurnedInProject["files"] }) {
  return (
    <section aria-labelledby="saved-heading">
      <h3 id="saved-heading" className={sectionHeading}>
        Saved files
      </h3>
      {files.length === 0 ? (
        <p className="mt-2">No files were linked to this project.</p>
      ) : (
        <ul className="mt-3 divide-y divide-border">
          {files.map(({ id, title, kind, pdfPath, problem }) => {
            const Icon = kind === "presentation" ? GoogleSlidesIcon : GoogleDocsIcon;
            return (
              <li key={id} className="flex min-h-16 items-center gap-4 py-3">
                <Icon className="h-9" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold break-words">{title}</p>
                  {problem && <p className="mt-0.5 text-sm">{problem}</p>}
                </div>
                {pdfPath && (
                  <a href={pdfPath} className={`${textLink} flex min-h-11 shrink-0 items-center`}>
                    PDF<span className="sr-only"> of {title}</span>
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
