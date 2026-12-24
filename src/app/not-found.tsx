import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/frontend/auth/AuthShell";
import { primaryButton, secondaryButton } from "@/frontend/shared/styles";

export const metadata: Metadata = { title: "Page not found · GroupSplit" };

export default function NotFound() {
  return (
    <AuthShell>
      <h1 className="display text-4xl sm:text-5xl">Page not found</h1>
      <p className="mt-4 text-lg text-muted">
        There&rsquo;s nothing at this address. The link may be old, or part of it may be missing.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/projects" className={primaryButton}>
          Go to your projects
        </Link>
        <Link href="/join" className={secondaryButton}>
          Enter an invite code
        </Link>
      </div>
    </AuthShell>
  );
}
