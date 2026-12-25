import Link from "next/link";
import type { DemoMode } from "@/middle/demo/password";
import { GoogleDocsIcon, GoogleSlidesIcon } from "@/frontend/shared/brandIcons";
import { Notice } from "@/frontend/shared/Notice";
import { textLink } from "@/frontend/shared/styles";
import { AuthShell } from "./AuthShell";
import { GoogleLink } from "./GoogleLink";
import { GoogleMark } from "./GoogleMark";

const ERROR_MESSAGES: Record<string, string> = {
  missing_code: "Google sent you back too early, so you’re not signed in yet. Press the button to try again.",
  bad_state:
    "That took too long, or you started it in another tab. Press the button to try again. If you had an invite link, open the link again first.",
  denied: "You stopped on Google’s page, so you’re not signed in. Press the button when you’re ready.",
  exchange_failed: "Google knew you, but we couldn’t finish signing you in. Wait a minute, then try again.",
  start_failed: "We can’t reach Google at the moment. It isn’t your account. Try again in a few minutes.",
  closed: "GroupSplit is still being tested, so for now only invited testers can sign in.",
};

export function SignInPage({
  signInHref,
  configured,
  invited = false,
  error,
  demo,
}: {
  signInHref: string;
  configured: boolean;
  // They opened an invite link and will go back to it afterwards.
  invited?: boolean;
  error?: string;
  demo: DemoMode;
}) {
  return (
    <AuthShell>
      <h1 className="display text-4xl sm:text-5xl">{invited ? "You’re invited" : "Sign in"}</h1>
      <p className="mt-4 text-lg text-muted">
        {invited
          ? "Sign in to join your group’s project. Your invite will be waiting."
          : "Use your Google account. There’s no new password to remember."}
      </p>

      <div className="mt-8 grid gap-4">
        {error && (
          <Notice tone={error === "closed" ? "info" : "error"}>
            {ERROR_MESSAGES[error] ?? "That didn’t work. Press the button to try again."}
          </Notice>
        )}

        {configured ? (
          <GoogleLink href={signInHref} className="w-full sm:w-fit sm:min-w-80">
            <GoogleMark />
            Sign in with Google
          </GoogleLink>
        ) : (
          <Notice tone="info">
            Sign-in isn&rsquo;t set up on this server yet. Add the Supabase URL and publishable key to{" "}
            <code>.env.local</code> and restart.
          </Notice>
        )}
        <p className="text-sm text-muted">
          GroupSplit is for people 13 and older. Use a personal Gmail account for now, because many schools block new apps
          on school accounts.{" "}
          <Link href="/help#school" className={textLink}>
            What to do if yours does
          </Link>
        </p>
        {demo !== "off" && (
          <p>
            {demo === "open" ? "Only looking around?" : "Got a demo password?"}{" "}
            <Link href="/signin/demo" className={textLink}>
              Open the demo
            </Link>
          </p>
        )}
      </div>

      <section className="mt-10 border-t border-border pt-6" aria-labelledby="next-heading">
        <h2 id="next-heading" className="text-lg font-bold">
          What happens next
        </h2>
        <ol className="mt-3 grid list-decimal gap-3 pl-5 marker:font-semibold">
          <li>
            Pick your Google account. We get your name, email and profile picture link.{" "}
            <Link href="/privacy#saved" className={textLink}>
              What we save
            </Link>
          </li>
          <li>
            Google may say it hasn&rsquo;t verified this app. That&rsquo;s expected, because GroupSplit is a student research
            project. Press <strong>Continue</strong>.
          </li>
          <li>
            Connect Google Drive, or skip it for now. GroupSplit only opens the docs and slides your group links.
            <span className="mt-2 flex gap-1">
              <GoogleDocsIcon />
              <GoogleSlidesIcon />
            </span>
          </li>
        </ol>
      </section>
    </AuthShell>
  );
}
