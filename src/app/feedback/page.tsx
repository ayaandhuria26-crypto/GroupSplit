import type { Metadata } from "next";
import { FeedbackForm } from "@/frontend/feedback/FeedbackForm";
import { AppShell, PageTitle } from "@/frontend/shared/AppShell";
import { firstParam } from "@/middle/auth/redirects";
import { requireUser } from "@/middle/auth/session";
import { readCameFrom } from "@/middle/feedback/cameFrom";

export const metadata: Metadata = { title: "Feedback · GroupSplit" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ searchParams }: Props) {
  const cameFrom = readCameFrom(firstParam((await searchParams).from));
  await requireUser(cameFrom ? `/feedback?from=${encodeURIComponent(cameFrom.path)}` : "/feedback");

  return (
    <AppShell
      narrow
      band={
        <PageTitle
          title="Feedback"
          lead="Tell us what’s confusing, broken or missing. We see who sent it. Your group doesn’t see it."
          back={cameFrom ? { href: cameFrom.path, label: "Back" } : { href: "/projects", label: "All projects" }}
        />
      }
    >
      <FeedbackForm cameFrom={cameFrom} />
    </AppShell>
  );
}
