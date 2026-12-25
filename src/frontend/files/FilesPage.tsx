import type { FilesPageData } from "@/middle/files/service";
import { trackingSummary } from "@/middle/files/tracking";
import { ProjectShell } from "@/frontend/projects/ProjectShell";
import { Notice } from "@/frontend/shared/Notice";
import { smallButton, textLink } from "@/frontend/shared/styles";
import { TogetherSection } from "@/frontend/together/TogetherSection";
import { UploadSection } from "@/frontend/uploads/UploadSection";
import { AddFilePanel } from "./AddFilePanel";
import { ClosedFiles } from "./ClosedFiles";
import { FileRow } from "./FileRow";
import { LightUpNewFiles } from "./LightUpNewFiles";
import { RefreshFiles } from "./RefreshFiles";

// With more files than this, a phone has to scroll a long way to the link button.
const SHORT_LIST = 3;

export function FilesPage({ data, notice }: { data: FilesPageData; notice?: { tone: "info" | "error"; text: string } }) {
  const { files, projectStatus, isDemo, drive, connectHref } = data;
  if (projectStatus !== "active") {
    return (
      <ProjectShell id={data.projectId} name={data.projectName} current="files">
        {notice && (
          <div className="mb-8">
            <Notice tone={notice.tone}>{notice.text}</Notice>
          </div>
        )}
        <ClosedFiles data={data} status={projectStatus} />
      </ProjectShell>
    );
  }

  const linkedByViewer = files.some((file) => file.linker.who === "viewer");
  const waiting = files.filter((file) => file.status?.tone === "waiting");

  return (
    <ProjectShell id={data.projectId} name={data.projectName} current="files">
      <RefreshFiles waitingIds={waiting.map((file) => file.id)} />
      <LightUpNewFiles fileIds={files.map((file) => file.id)} />

      <div className="grid gap-3 not-empty:mb-8">
        {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
        {drive.connected && drive.health === "expiring" && linkedByViewer && (
          <Notice tone="info">
            Your Google Drive connection works until {drive.end}. Reconnect before then to keep your files tracked.{" "}
            <a href={connectHref} className={textLink}>
              Reconnect Google Drive
            </a>
          </Notice>
        )}
      </div>

      {/* On phones the panel comes right after the list. On wide screens it sits beside everything. */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-12">
        <section aria-labelledby="files-heading">
          <h2 id="files-heading" className="display text-3xl sm:text-4xl">
            {files.length === 0 ? "No files linked yet" : `${files.length} linked ${files.length === 1 ? "file" : "files"}`}
          </h2>
          {files.length === 0 ? (
            !isDemo && (
              <p className="mt-3 max-w-xl text-lg text-muted">
                Link the Google Docs and Slides your group works in. Do it before you start writing, so everyone&rsquo;s
                part is on record from the first line.
              </p>
            )
          ) : (
            <>
              <p aria-live="polite" className="mt-2 text-lg text-muted">
                {trackingSummary(files.flatMap((file) => file.status ?? []))}
              </p>
              {files.length > SHORT_LIST && (
                <a href="#add-file" className={`${smallButton} mt-4 lg:hidden`}>
                  Add another file
                </a>
              )}
              <ul className="mt-3 divide-y divide-border">
                {files.map((file) => (
                  <FileRow key={file.id} file={file} projectId={data.projectId} connectHref={connectHref} />
                ))}
              </ul>
            </>
          )}
        </section>

        <AddFilePanel {...data} />

        <div className="grid grid-cols-1 gap-12">
          <section aria-labelledby="counting-heading" className="max-w-xl">
            <h2 id="counting-heading" className="text-lg font-bold">
              Making sure everyone&rsquo;s writing counts
            </h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted marker:text-input">
              <li>Each file only needs linking once. After that, everyone&rsquo;s edits in it are on record.</li>
              <li>Write while signed in to Google with the account you use here, so your words get your name.</li>
              <li>GroupSplit checks linked files every few minutes. You don&rsquo;t have to keep this page open.</li>
            </ul>
          </section>
          <TogetherSection {...data} isOpen />
          <UploadSection {...data} isOpen />
        </div>
      </div>
    </ProjectShell>
  );
}
