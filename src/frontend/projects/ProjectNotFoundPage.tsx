import Link from "next/link";
import { AppShell } from "@/frontend/shared/AppShell";
import { primaryButton } from "@/frontend/shared/styles";

export function ProjectNotFoundPage() {
  return (
    <AppShell>
      <h1 className="text-3xl font-bold tracking-tight">Project not found</h1>
      <p className="mt-2 text-muted">
        It may have been deleted, or you&rsquo;re not a member yet. If a teammate sent you an invite, open their link
        or enter the code on the Join page.
      </p>
      <div className="mt-8">
        <Link href="/projects" className={primaryButton}>
          Back to your projects
        </Link>
      </div>
    </AppShell>
  );
}
