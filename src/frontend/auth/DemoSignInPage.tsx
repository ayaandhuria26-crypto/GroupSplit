import Link from "next/link";
import { textLink } from "@/frontend/shared/styles";
import { AuthShell } from "./AuthShell";
import { DemoPasswordForm } from "./DemoPasswordForm";

export function DemoSignInPage({ visitorName }: { visitorName: string }) {
  return (
    <AuthShell>
      <h1 className="display text-4xl sm:text-5xl">Open the demo</h1>
      <p className="mt-4 text-lg text-muted">
        You&rsquo;ll be {visitorName}, one of four students who are almost done with a project about hot cities. The
        people and their work are made up, so try anything you like.
      </p>

      <DemoPasswordForm />

      <p className="mt-10 border-t border-border pt-6 text-muted">
        Here for your own group?{" "}
        <Link href="/signin" className={textLink}>
          Sign in with Google
        </Link>
      </p>
    </AuthShell>
  );
}
