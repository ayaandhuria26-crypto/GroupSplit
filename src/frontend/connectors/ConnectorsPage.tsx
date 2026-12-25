import Link from "next/link";
import type { OwnFileView } from "@/middle/files/service";
import type { DriveView } from "@/middle/google/driveConnection";
import { AppShell, PageTitle } from "@/frontend/shared/AppShell";
import { GitHubIcon, GoogleDriveIcon, MicrosoftIcon } from "@/frontend/shared/brandIcons";
import { formatDay } from "@/frontend/shared/formatDate";
import { CheckIcon, WarningIcon } from "@/frontend/shared/icons";
import { Notice } from "@/frontend/shared/Notice";
import { dangerButton, primaryButton, secondaryButton, sectionHeading, textLink } from "@/frontend/shared/styles";

const NOTICES: Record<string, { tone: "error" | "success" | "info"; text: string }> = {
  connected: { tone: "success", text: "Google Drive is connected." },
  disconnected: { tone: "info", text: "Google Drive is disconnected. GroupSplit can no longer open your files." },
  demo: { tone: "info", text: "Nothing was connected." },
  denied: { tone: "info", text: "Google Drive wasn’t connected. You can try again whenever you’re ready." },
  bad_state: { tone: "error", text: "That try took too long or got mixed up with another one. Try connecting again." },
  missing_scope: {
    tone: "error",
    text: "Google didn’t give file access. On Google’s screen, leave the box for “files you use with this app” checked.",
  },
  too_broad: { tone: "error", text: "Google gave more access than GroupSplit asks for, so we refused it. Try again." },
  exchange_failed: { tone: "error", text: "We couldn’t finish connecting to Google. Try again." },
  unavailable: { tone: "error", text: "Connecting to Google isn’t possible right now. Try again later." },
};

export function ConnectorsPage({
  isDemo,
  drive,
  files,
  notice,
  connectHref,
  backHref,
  disconnectAction,
}: {
  isDemo: boolean;
  drive: DriveView;
  // Files the viewer linked. Null when they couldn't be loaded.
  files: OwnFileView[] | null;
  notice?: string;
  connectHref: string;
  backHref: string | null;
  disconnectAction: string;
}) {
  const message = notice && Object.hasOwn(NOTICES, notice) ? NOTICES[notice] : undefined;

  return (
    <AppShell
      narrow
      band={<PageTitle title="Connectors" lead="Where your group’s work lives. Each one only sees the files you pick." />}
    >
      {message && (
        <div className="mb-8">
          <Notice tone={message.tone}>
            {message.text}
            {backHref && (
              <>
                {" "}
                <Link href={backHref} className={textLink}>
                  Go back to where you were
                </Link>
              </>
            )}
          </Notice>
        </div>
      )}

      <section aria-labelledby="drive-heading" className="rounded-xl bg-surface p-5 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <GoogleDriveIcon className="h-14 w-14 shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 id="drive-heading" className={sectionHeading}>
              Google Drive
            </h2>
            {isDemo ? (
              <p className="mt-1 text-muted">Your project is made up, so there is no Google Drive to connect.</p>
            ) : (
              <ConnectionStatus drive={drive} />
            )}
          </div>
          {!isDemo && (
            <a href={connectHref} className={drive.connected && drive.health === "ok" ? secondaryButton : primaryButton}>
              {drive.connected ? "Reconnect" : "Connect"}
            </a>
          )}
        </div>

        {drive.connected && (
          <>
            {drive.health !== "ok" && <p className="mt-5">{reconnectAdvice(drive.health, files)}</p>}
            <div className="mt-5">
              {drive.end && (
                <details className="text-sm">
                  <summary className="w-fit py-1.5 font-semibold text-muted hover:text-foreground">
                    Why does the connection run out?
                  </summary>
                  <p className="mt-1">
                    GroupSplit is still being tested, and Google ends every connection to an app in testing after 7
                    days. Reconnecting takes a few seconds, and your files stay linked.
                  </p>
                </details>
              )}
              <Disconnect files={files} action={disconnectAction} />
            </div>
          </>
        )}
      </section>

      <WhatItSees />
      {drive.connected && files && <OwnFiles files={files} />}

      <section aria-labelledby="later-heading" className="mt-12">
        <h2 id="later-heading" className={sectionHeading}>
          Not built yet
        </h2>
        <ul className="mt-4 grid gap-4 text-muted">
          <li className="flex items-center gap-3">
            <span className="flex w-8 justify-center"><GitHubIcon /></span>
            GitHub, for coding projects
          </li>
          <li className="flex items-center gap-3">
            <span className="flex w-8 justify-center"><MicrosoftIcon /></span>
            Microsoft Word and PowerPoint
          </li>
        </ul>
      </section>
    </AppShell>
  );
}

function ConnectionStatus({ drive }: { drive: DriveView }) {
  if (!drive.connected) {
    return <p className="mt-1 text-muted">Not connected. You need it to link Google Docs and Slides.</p>;
  }
  if (!drive.end) {
    return (
      <p className="mt-1 flex items-start gap-1.5 font-semibold text-good">
        <CheckIcon className="mt-1 h-4 w-4" />
        Connected since {formatDay(drive.connectedAt)}
      </p>
    );
  }
  const expired = drive.health === "expired";
  return (
    <>
      <p className={`mt-1 flex items-start gap-1.5 font-semibold ${expired ? "text-bad" : "text-good"}`}>
        {expired ? <WarningIcon className="mt-1 h-4 w-4" /> : <CheckIcon className="mt-1 h-4 w-4" />}
        {expired ? `Ran out. It worked until ${drive.end}.` : `Works until ${drive.end}`}
      </p>
      <p className="text-sm text-muted">Connected on {formatDay(drive.connectedAt)}</p>
    </>
  );
}

function reconnectAdvice(health: "expiring" | "expired", files: OwnFileView[] | null): string {
  const linkedSome = files === null || files.length > 0;
  if (health === "expiring") {
    return linkedSome
      ? "Reconnect before then to keep the files you linked tracked."
      : "Reconnect before then if you want to link files later.";
  }
  return linkedSome
    ? "Reconnect to start tracking the files you linked again."
    : "Reconnect when you want to link files.";
}

function Disconnect({ files, action }: { files: OwnFileView[] | null; action: string }) {
  return (
    <details className="text-sm">
      <summary className="w-fit py-1.5 font-semibold text-muted hover:text-foreground">Disconnect Google Drive</summary>
      <p className="mt-1">
        {files?.length === 0
          ? "No open project uses a file you linked, so nothing else changes. You can connect again whenever you like."
          : `${files?.length === 1 ? "The file you linked" : "The files you linked"} will stop being tracked for your whole group, until you reconnect or a teammate links ${files?.length === 1 ? "it" : "them"} again. That time shows as “not tracked”, never as nobody working.`}
      </p>
      <form action={action} method="post" className="mt-3">
        <button type="submit" className={dangerButton}>
          Yes, disconnect
        </button>
      </form>
    </details>
  );
}

function WhatItSees() {
  return (
    <section aria-labelledby="sees-heading" className="mt-12">
      <h2 id="sees-heading" className={sectionHeading}>
        What GroupSplit can see
      </h2>
      <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div>
          <h3 className="font-bold">It can see</h3>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-muted marker:text-input">
            <li>The files you pick, or ask it to make</li>
            <li>The text in them, and who changed it when</li>
          </ul>
        </div>
        <div>
          <h3 className="font-bold">It can&rsquo;t see</h3>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-muted marker:text-input">
            <li>Any other file in your Google Drive</li>
            <li>Your emails, photos or calendar</li>
          </ul>
        </div>
      </div>
      <p className="mt-4 text-muted">
        Google&rsquo;s own screen says GroupSplit may also edit and delete those files. It never does. It only reads
        them, and makes a new one when you ask.
      </p>
    </section>
  );
}

function OwnFiles({ files }: { files: OwnFileView[] }) {
  return (
    <section aria-labelledby="own-files-heading" className="mt-12">
      <h2 id="own-files-heading" className={sectionHeading}>
        Files that use this connection
      </h2>
      {files.length === 0 ? (
        <p className="mt-3 text-muted">
          None right now. Open one of{" "}
          <Link href="/projects" className={`${textLink} text-foreground`}>
            your projects
          </Link>{" "}
          and go to Files to link one.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-border">
          {files.map((file) => (
            <li key={file.id} className="py-3">
              <p className="line-clamp-2 font-semibold break-words">{file.title}</p>
              <p className="text-sm break-words text-muted">
                In{" "}
                <Link href={file.href} className="inline-block py-1 underline underline-offset-4 hover:text-foreground">
                  {file.projectName}
                </Link>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
