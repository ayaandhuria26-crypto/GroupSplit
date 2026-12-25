import Link from "next/link";
import { primaryButton, textLink } from "@/frontend/shared/styles";
import { AuthShell } from "./AuthShell";
import { DemoButton } from "./DemoButton";
import { DemoPasswordForm } from "./DemoPasswordForm";

export function DemoSignInPage({ visitorName, needsPassword }: { visitorName: string; needsPassword: boolean }) {
  return (
    <AuthShell>
      <h1 className="display text-4xl sm:text-5xl">Open the demo</h1>
      <p className="mt-4 text-lg text-muted">
        You&rsquo;ll be {visitorName}, one of four students who are almost done with a project about hot cities. The
        people and their work are made up, so try anything you like.
      </p>

      <div className="mt-8">
        {needsPassword ? <DemoPasswordForm /> : <DemoButton className={primaryButton}>Open the demo</DemoButton>}
      </div>
      <p className="mt-3 text-sm text-muted">
        This takes a few seconds, because everyone gets their own project. It disappears after a day, and once you sign out
        you can&rsquo;t get back into it.
      </p>

      <p className="mt-10 border-t border-border pt-6 text-muted">
        Here for your own group?{" "}
        <Link href="/signin" className={textLink}>
          Sign in with Google
        </Link>
      </p>
    </AuthShell>
  );
}
