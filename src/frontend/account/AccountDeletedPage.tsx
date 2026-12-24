import Link from "next/link";
import { AuthShell } from "@/frontend/auth/AuthShell";
import { primaryButton, textLink } from "@/frontend/shared/styles";

export function AccountDeletedPage() {
  return (
    <AuthShell>
      <h1 className="display text-4xl sm:text-5xl">Your account is deleted</h1>
      <p className="mt-4 text-lg text-muted">
        Your name, email and Google Drive access are gone from GroupSplit, and you&rsquo;re signed out.
      </p>
      <p className="mt-4">
        Google may still list GroupSplit as an app you signed in to.{" "}
        <a href="https://support.google.com/accounts/answer/13533235" className={textLink}>
          Google&rsquo;s help page
        </a>{" "}
        shows how to take it off that list.
      </p>
      <p className="mt-4">You can come back any time. You&rsquo;d start with a new, empty account.</p>
      <Link href="/" className={`${primaryButton} mt-8`}>
        Go to the front page
      </Link>
    </AuthShell>
  );
}
