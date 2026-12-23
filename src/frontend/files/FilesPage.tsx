import Link from "next/link";
import { unlinkFile } from "@/middle/files/actions";
import type { FilesPageData, LinkedFileView } from "@/middle/files/service";
import { AppShell } from "@/frontend/shared/AppShell";
import { errorBanner, primaryButton } from "@/frontend/shared/styles";
import { LinkFilePicker } from "./LinkFilePicker";

const linkedAtFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

const gapFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function FilesPage({ data, notice }: { data: FilesPageData; notice?: { tone: "info" | "error"; text: string } }) {
  return (
    <AppShell>
      <Link href={`/projects/${data.projectId}`} className="text-sm text-muted hover:text-foreground">
        &larr; {data.projectName}
      </Link>
      <h1 className="mt-3 text-3xl font-bold tracking-tight">Linked files</h1>
      <p className="mt-2 text-muted">
        Link the Google Docs and Slides your group works in. GroupSplit only sees the files you pick here, never the
        rest of your Drive.
      </p>

      {notice && (
        <p
          role="status"
          className={
            notice.tone === "error"
              ? `mt-6 ${errorBanner}`
              : "mt-6 rounded-lg border border-border bg-accent-soft px-4 py-3 text-sm"
          }
        >
          {notice.text}
        </p>
      )}

      {data.driveConnected && data.driveHealth !== "ok" && (
        <p role="status" className={`mt-6 ${errorBanner}`}>
          {data.driveHealth === "expiring"
            ? "Your Google Drive connection runs out soon. Reconnect now so your files stay tracked. "
            : "Your Google Drive connection has probably run out, so files you linked may not be tracked. "}
          <a href={data.connectHref} className="font-medium underline">
            Reconnect Google Drive
          </a>
        </p>
      )}

      <section className="mt-6 rounded-xl border border-border bg-surface p-5" aria-labelledby="link-heading">
        <h2 id="link-heading" className="font-semibold">
          Add a file
        </h2>
        {data.driveConnected ? (
          <>
            <p className="mt-1 mb-4 text-sm text-muted">
              You need edit access to the file, so GroupSplit can read its version history.
            </p>
            <LinkFilePicker projectId={data.projectId} connectHref={data.connectHref} />
          </>
        ) : (
          <>
            <p className="mt-1 mb-4 text-sm text-muted">
              Connect Google Drive first. You&rsquo;ll come straight back here afterwards.
            </p>
            <a href={data.connectHref} className={primaryButton}>
              Connect Google Drive
            </a>
          </>
        )}
      </section>

      <section className="mt-10" aria-labelledby="files-heading">
        <h2 id="files-heading" className="text-lg font-semibold">
          Files in this project
        </h2>
        {data.files.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-border p-5 text-sm text-muted">
            No files linked yet.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-surface">
            {data.files.map((file) => (
              <FileRow key={file.id} file={file} projectId={data.projectId} />
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  );
}

function FileRow({ file, projectId }: { file: LinkedFileView; projectId: string }) {
  const linkedBy = file.linkedByViewer ? "you" : (file.linkedByName ?? "a former member");

  return (
    <li className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <FileIcon kind={file.kind} />
        <div className="min-w-0">
          <a
            href={file.openUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block truncate font-medium hover:underline"
          >
            {file.title}
          </a>
          <p className="text-sm text-muted">
            {file.kindLabel} · linked by {linkedBy} on {linkedAtFormat.format(new Date(file.linkedAt))}
          </p>
          <p className={`text-sm ${file.tracking.tone === "problem" ? "font-medium text-red-700 dark:text-red-300" : "text-muted"}`}>
            {file.tracking.text}
          </p>
          {file.pastGaps.length > 0 && (
            <details className="mt-1 text-sm text-muted">
              <summary className="cursor-pointer">Not tracked at times ({file.pastGaps.length})</summary>
              <ul className="mt-1 list-disc pl-5">
                {file.pastGaps.map((gap) => (
                  <li key={gap.from}>
                    {gapFormat.format(new Date(gap.from))} to {gapFormat.format(new Date(gap.to))}: {gap.reason}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3 text-sm">
        <a href={file.openUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-accent hover:underline">
          Open in Google
        </a>
        {file.canUnlink && (
          <form action={unlinkFile}>
            <input type="hidden" name="projectId" value={projectId} />
            <input type="hidden" name="linkId" value={file.id} />
            <button type="submit" className="text-muted hover:text-foreground hover:underline">
              Unlink
            </button>
          </form>
        )}
      </div>
    </li>
  );
}

function FileIcon({ kind }: { kind: LinkedFileView["kind"] }) {
  const isSlides = kind === "presentation";
  return (
    <span
      aria-hidden="true"
      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-xs font-bold text-white ${
        isSlides ? "bg-amber-500" : "bg-blue-600"
      }`}
    >
      {isSlides ? "S" : "D"}
    </span>
  );
}
