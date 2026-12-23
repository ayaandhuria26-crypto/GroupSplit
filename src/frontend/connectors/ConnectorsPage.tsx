import Link from "next/link";
import { AuthShell, Notice, primaryButton, secondaryButton } from "@/frontend/auth/AuthShell";
import { GoogleMark } from "@/frontend/auth/GoogleMark";

export type DriveStatusView =
  | { connected: false }
  | { connected: true; connectedAt: string; health: "ok" | "expiring" | "expired" };

const NOTICES: Record<string, { tone: "error" | "success" | "info"; text: string }> = {
  connected: { tone: "success", text: "Google Drive is connected." },
  disconnected: { tone: "info", text: "Google Drive is disconnected. GroupSplit can no longer open your files." },
  denied: { tone: "info", text: "Google Drive wasn't connected. You can try again whenever you're ready." },
  bad_state: { tone: "error", text: "That connection attempt expired or didn't match. Please try again." },
  missing_scope: {
    tone: "error",
    text: "Google didn't give file access. On Google's screen, keep the box for \u201cfiles you use with this app\u201d ticked.",
  },
  too_broad: { tone: "error", text: "Google granted more access than GroupSplit asks for, so we refused it. Please try again." },
  exchange_failed: { tone: "error", text: "We couldn't finish connecting to Google. Please try again." },
  unavailable: { tone: "error", text: "The connection service isn't available right now. Please try again later." },
};

export function ConnectorsPage({
  drive,
  notice,
  connectHref,
  disconnectAction,
  signOutAction,
}: {
  drive: DriveStatusView;
  notice?: string;
  connectHref: string;
  disconnectAction: string;
  signOutAction: string;
}) {
  const message = notice ? NOTICES[notice] : undefined;

  return (
    <AuthShell wide>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight">Connectors</h1>
        <Link href="/projects" className="text-sm font-medium text-accent hover:underline">
          Your projects
        </Link>
      </div>
      <p className="mt-3 text-muted">Accounts GroupSplit can read from. Each one only sees the files you pick.</p>

      {message && (
        <div className="mt-6">
          <Notice tone={message.tone}>{message.text}</Notice>
        </div>
      )}

      <section aria-labelledby="drive-heading" className="mt-6 rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <GoogleMark />
            <div>
              <h2 id="drive-heading" className="font-semibold">
                Google Drive
              </h2>
              <p className="mt-1 text-sm text-muted">
                {drive.connected ? `Connected on ${drive.connectedAt}` : "Not connected"}
              </p>
              {drive.connected && drive.health !== "ok" && (
                <p className="mt-1 text-sm font-medium text-red-700 dark:text-red-300">
                  {drive.health === "expiring"
                    ? "This connection runs out soon. Reconnect to keep your files tracked."
                    : "This connection has probably run out. Reconnect to keep your files tracked."}
                </p>
              )}
            </div>
          </div>

          {drive.connected ? (
            <div className="flex gap-2">
              <a href={connectHref} className={secondaryButton}>
                Reconnect
              </a>
              <form action={disconnectAction} method="post">
                <button type="submit" className={secondaryButton}>
                  Disconnect
                </button>
              </form>
            </div>
          ) : (
            <a href={connectHref} className={primaryButton}>
              Connect
            </a>
          )}
        </div>
      </section>

      <form action={signOutAction} method="post" className="mt-10">
        <button type="submit" className="text-sm text-muted hover:underline">
          Sign out
        </button>
      </form>
    </AuthShell>
  );
}
