import type { TeacherFile } from "@/middle/submission/teacherLink";
import { GoogleDocsIcon, GoogleSlidesIcon } from "@/frontend/shared/brandIcons";
import { Notice } from "@/frontend/shared/Notice";
import { sectionHeading, smallButton, smallPrimaryButton } from "@/frontend/shared/styles";

// The files as they were when the project was turned in.
export function TeacherFiles({ files, downloadFailed }: { files: TeacherFile[]; downloadFailed: boolean }) {
  return (
    <section id="files" aria-labelledby="files-heading" className="scroll-mt-6">
      <h2 id="files-heading" className={sectionHeading}>
        The files
      </h2>
      <p className="mt-2">
        {files.length > 0
          ? "Exactly as they were when the project was turned in. Later changes in Google aren’t in here."
          : "The group didn’t link any files, so there is nothing to open."}
      </p>
      {downloadFailed && (
        <div className="mt-4 print:hidden">
          <Notice tone="error">
            That PDF couldn&rsquo;t be opened. Try again in a minute. If it still doesn&rsquo;t work, ask the group for the
            file.
          </Notice>
        </div>
      )}
      <ul className="mt-4 divide-y divide-border">
        {files.map((file) => (
          <FileRow key={file.id} file={file} />
        ))}
      </ul>
    </section>
  );
}

function FileRow({ file: { title, kind, href, problem } }: { file: TeacherFile }) {
  const Icon = kind === "presentation" ? GoogleSlidesIcon : GoogleDocsIcon;
  return (
    <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:gap-6">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <Icon className="h-9" />
        <div className="min-w-0">
          <p className="font-bold break-words">{title}</p>
          {!href && <p className="mt-0.5 text-muted">{problem ?? "There is no PDF of this file."}</p>}
        </div>
      </div>
      {href && (
        // Plain links: the address behind them only works for a minute, so
        // nothing may open it before the teacher does.
        <div className="flex shrink-0 gap-2 max-sm:*:flex-1 print:hidden">
          <a href={`${href}?open`} target="_blank" rel="noopener" className={smallPrimaryButton}>
            Open<span className="sr-only"> {title} (opens in a new tab)</span>
          </a>
          <a href={href} className={smallButton}>
            Download<span className="sr-only"> {title}</span>
          </a>
        </div>
      )}
    </li>
  );
}
