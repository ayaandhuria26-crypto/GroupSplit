import { AuthShell, Notice, primaryButton } from "./AuthShell";
import { GoogleMark } from "./GoogleMark";

const ERROR_MESSAGES: Record<string, string> = {
  missing_code: "Google didn't send us back a sign-in code. Please try again.",
  bad_state: "That sign-in link expired or came from another tab. Please try again.",
  denied: "Sign-in was cancelled on Google's page.",
  exchange_failed: "We couldn't finish signing you in. Please try again.",
  start_failed: "We couldn't reach Google sign-in. Please try again in a moment.",
};

export function SignInPage({
  signInHref,
  configured,
  error,
}: {
  signInHref: string;
  configured: boolean;
  error?: string;
}) {
  return (
    <AuthShell>
      <h1 className="text-3xl font-bold tracking-tight">Sign in</h1>
      <p className="mt-3 text-muted">
        GroupSplit uses your Google account for your name and email. Nothing else is shared at this step.
      </p>

      <div className="mt-8 space-y-4">
        {error && <Notice tone="error">{ERROR_MESSAGES[error] ?? "Something went wrong. Please try again."}</Notice>}

        {configured ? (
          // A plain link: the route handler starts the Google flow and sets the PKCE cookie.
          <a href={signInHref} className={`${primaryButton} w-full`}>
            <GoogleMark />
            Sign in with Google
          </a>
        ) : (
          <Notice tone="info">
            Sign-in isn&rsquo;t set up on this server yet. Add the Supabase URL and publishable key to{" "}
            <code>.env.local</code> and restart.
          </Notice>
        )}
      </div>

      <p className="mt-8 text-sm text-muted">
        After signing in you can choose to connect Google Drive, so GroupSplit can read only the files your group picks.
      </p>
    </AuthShell>
  );
}
