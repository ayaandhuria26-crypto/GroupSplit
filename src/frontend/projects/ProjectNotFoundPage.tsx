import Link from "next/link";
import { AppShell, PageTitle } from "@/frontend/shared/AppShell";
import { primaryButton, secondaryButton } from "@/frontend/shared/styles";

export function ProjectNotFoundPage() {
  return (
    <AppShell narrow band={<PageTitle title="Project not found" />}>
      <p className="text-lg text-muted">
        It may have been deleted, or you&rsquo;re not in it yet. If you have more than one Google account, check that
        you&rsquo;re signed in with the right one.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/projects" className={primaryButton}>
          Back to your projects
        </Link>
        <Link href="/join" className={secondaryButton}>
          Enter an invite code
        </Link>
      </div>
    </AppShell>
  );
}
