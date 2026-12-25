import { unlinkFile } from "@/middle/files/actions";
import type { LinkedFileView } from "@/middle/files/service";
import type { FileStatus, Linker } from "@/middle/files/tracking";
import { GoogleDocsIcon, GoogleSlidesIcon } from "@/frontend/shared/brandIcons";
import { formatDay } from "@/frontend/shared/formatDate";
import { DotsIcon, WarningIcon } from "@/frontend/shared/icons";
import { Menu } from "@/frontend/shared/Menu";
import { dangerButton, menuItem, textLink } from "@/frontend/shared/styles";
import { SubmitButton } from "@/frontend/shared/SubmitButton";

export function FileRow({ file, projectId, connectHref }: { file: LinkedFileView; projectId: string; connectHref: string }) {
  const Icon = file.kind === "presentation" ? GoogleSlidesIcon : GoogleDocsIcon;
  const title = <span className="line-clamp-2">{file.title}</span>;

  return (
    <li id={`file-${file.id}`} className="flex items-start gap-4 py-5">
      <Icon className="mt-1 h-10" />
      <div className="min-w-0 flex-1">
        <h3 className="text-lg leading-snug font-bold break-words">
          {file.openUrl ? (
            <a href={file.openUrl} target="_blank" rel="noopener noreferrer" className="-my-2 block py-2 hover:underline">
              {title}
              <span className="sr-only"> (opens in Google)</span>
            </a>
          ) : (
            title
          )}
        </h3>
        {file.status && <Status status={file.status} connectHref={connectHref} />}
        <p className="mt-1 text-sm text-muted">
          {file.kindLabel}, linked by {linkerName(file.linker)} on{" "}
          <span className="whitespace-nowrap">{formatDay(new Date(file.linkedAt))}</span>
        </p>
        {file.pastGaps.length > 0 && (
          <details className="mt-1 text-sm text-muted">
            <summary className="w-fit py-3">
              {file.pastGaps.length === 1
                ? "An earlier time it wasn’t tracked"
                : `Earlier times it wasn’t tracked (${file.pastGaps.length})`}
            </summary>
            <ul className="list-disc pl-5">
              {file.pastGaps.map((gap) => (
                <li key={gap.from}>{gap.text}</li>
              ))}
            </ul>
          </details>
        )}
      </div>

      {file.unlink && (
        <Menu label={`More for ${file.title}`} trigger={<DotsIcon />}>
          {file.openUrl && (
            <a href={file.openUrl} target="_blank" rel="noopener noreferrer" className={menuItem}>
              Open in Google
            </a>
          )}
          <Unlink file={file} projectId={projectId} />
        </Menu>
      )}
    </li>
  );
}

function Status({ status, connectHref }: { status: FileStatus; connectHref: string }) {
  const problem = status.tone === "problem";
  return (
    <>
      <p className={`mt-1 flex items-start gap-1.5 ${problem ? "font-semibold text-bad" : ""}`}>
        {problem && <WarningIcon className="mt-1 h-4 w-4" />}
        {status.text}
      </p>
      {status.advice && (
        <p className={problem ? "" : "text-sm text-muted"}>
          {status.advice}
          {status.reconnect && (
            <>
              {" "}
              <a href={connectHref} className={textLink}>
                Reconnect Google Drive
              </a>
            </>
          )}
        </p>
      )}
    </>
  );
}

function linkerName(linker: Linker): string {
  if (linker.who === "viewer") return "you";
  return linker.who === "teammate" ? linker.name : "a former member";
}

// Opens to ask first. <details> works even before the page's scripts load.
function Unlink({ file, projectId }: { file: LinkedFileView; projectId: string }) {
  return (
    <details>
      <summary className={`${menuItem} list-none text-bad [&::-webkit-details-marker]:hidden`}>
        Unlink<span className="sr-only"> {file.title}</span>
      </summary>
      <div className="px-3 pt-1 pb-3 text-sm text-muted">
        {file.unlink === "has_history" ? (
          <p>
            This one stays linked. It already has a record of who wrote what, and unlinking would erase that for
            everyone.
          </p>
        ) : (
          <form action={unlinkFile}>
            <input type="hidden" name="projectId" value={projectId} />
            <input type="hidden" name="linkId" value={file.id} />
            <p>GroupSplit stops saving copies of this file. The file itself stays in Google Drive.</p>
            <SubmitButton pendingText="Unlinking…" label={`Yes, unlink ${file.title}`} className={`${dangerButton} mt-3 w-full`}>
              Yes, unlink it
            </SubmitButton>
          </form>
        )}
      </div>
    </details>
  );
}
