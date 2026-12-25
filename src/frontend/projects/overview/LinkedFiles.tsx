import Link from "next/link";
import type { ProjectHome } from "@/middle/projects/types";
import { GoogleDocsIcon, GoogleSlidesIcon } from "@/frontend/shared/brandIcons";
import { sectionHeading, textLink } from "@/frontend/shared/styles";

const SHOWN = 4;

export function LinkedFiles({ href, project }: { href: string; project: ProjectHome }) {
  const { files, status, trackingKnown } = project;

  return (
    <section aria-labelledby="files-heading">
      <h2 id="files-heading" className={sectionHeading}>
        Linked files
      </h2>
      {files.length === 0 ? (
        <p className="mt-3 text-muted">No files were linked to this project.</p>
      ) : (
        <>
          <ul className="mt-3 divide-y divide-border">
            {files.slice(0, SHOWN).map((file) => (
              <li key={file.id}>
                {file.openUrl ? (
                  <a
                    href={file.openUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="relative flex min-h-14 items-center gap-3 rounded-md py-2 font-semibold hover:underline"
                  >
                    <IconAndTitle file={file} />
                    <span className="sr-only"> (opens in Google)</span>
                  </a>
                ) : (
                  <p className="flex min-h-14 items-center gap-3 py-2 font-semibold">
                    <IconAndTitle file={file} />
                  </p>
                )}
              </li>
            ))}
          </ul>
          {status === "active" && (
            <p className="mt-2 text-sm text-muted">
              {trackingKnown
                ? "Writing only counts in Docs and Slides that are linked here."
                : "We couldn’t check whether these are being tracked. Refresh the page to try again."}
            </p>
          )}
          <Link href={href} transitionTypes={["forward"]} className={`${textLink} inline-flex min-h-11 items-center`}>
            {files.length > SHOWN ? `See all ${files.length} files` : "Open files"}
          </Link>
        </>
      )}
    </section>
  );
}

function IconAndTitle({ file: { kind, title } }: { file: ProjectHome["files"][number] }) {
  return (
    <>
      {kind === "presentation" ? <GoogleSlidesIcon className="h-8" /> : <GoogleDocsIcon className="h-8" />}
      <span className="min-w-0 truncate">{title}</span>
    </>
  );
}
