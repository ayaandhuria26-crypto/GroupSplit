import { MAX_PICKED_FILES } from "@/middle/files/rules";
import type { FilesPageData } from "@/middle/files/service";
import { GoogleDocsIcon, GoogleDriveIcon, GoogleSlidesIcon } from "@/frontend/shared/brandIcons";
import { primaryButton } from "@/frontend/shared/styles";
import { LinkFilePicker } from "./LinkFilePicker";
import { NewGoogleFile } from "./NewGoogleFile";

export function AddFilePanel({ projectId, projectName, isDemo, drive, connectHref }: FilesPageData) {
  const ready = drive.connected && drive.health !== "expired";

  return (
    <section
      id="add-file"
      aria-labelledby="add-file-heading"
      className="scroll-mt-6 overflow-clip rounded-xl bg-surface p-5 sm:p-6 lg:col-start-2 lg:row-span-2 lg:row-start-1"
    >
      {isDemo ? (
        <>
          <GoogleDriveIcon className="h-12 w-12" />
          <h2 id="add-file-heading" className="mt-4 text-lg font-bold">
            Linking files
          </h2>
          <p className="mt-1 text-muted">
            This is a made-up project, so there is no Google Drive to connect. In a real one, your group links its Docs
            and Slides here.
          </p>
        </>
      ) : ready ? (
        <>
          <span className="flex gap-1.5">
            <GoogleDocsIcon className="h-12" />
            <GoogleSlidesIcon className="h-12" />
          </span>
          <h2 id="add-file-heading" className="mt-4 text-lg font-bold">
            Link files you already have
          </h2>
          <p className="mt-1 mb-5 text-muted">
            Pick Docs and Slides you can edit, up to {MAX_PICKED_FILES} at once. GroupSplit only sees the files you
            pick, never the rest of your Drive.
          </p>
          <LinkFilePicker projectId={projectId} connectHref={connectHref} />

          <h2 className="mt-8 mb-3 text-lg font-bold">Or start with an empty one</h2>
          <NewGoogleFile projectId={projectId} suggestedName={projectName} connectHref={connectHref} />
        </>
      ) : (
        <>
          <GoogleDriveIcon className="h-12 w-12" />
          <h2 id="add-file-heading" className="mt-4 text-lg font-bold">
            {drive.connected ? "Reconnect Google Drive" : "Connect Google Drive first"}
          </h2>
          <p className="mt-1 mb-5 text-muted">
            {drive.connected
              ? `Your connection worked until ${drive.end}. Reconnect to link files and keep yours tracked. You’ll come straight back here.`
              : "You’ll come straight back here afterwards. GroupSplit only sees the files you pick."}
          </p>
          <a href={connectHref} className={primaryButton}>
            {drive.connected ? "Reconnect Google Drive" : "Connect Google Drive"}
          </a>
        </>
      )}
    </section>
  );
}
