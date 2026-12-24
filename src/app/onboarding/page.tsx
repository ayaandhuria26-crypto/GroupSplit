import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingPage } from "@/frontend/onboarding/OnboardingPage";
import { firstParam, safeNextPath, withNext } from "@/middle/auth/redirects";
import { requireUser } from "@/middle/auth/session";
import { hasDriveConnection, isDemoVisitor } from "@/middle/google/driveConnection";

export const metadata: Metadata = { title: "Connect Google Drive · GroupSplit" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Onboarding({ searchParams }: Props) {
  const next = safeNextPath(firstParam((await searchParams).next));
  const user = await requireUser(withNext("/onboarding", next));

  if (await hasDriveConnection(user.id)) redirect(next);
  // That page says why a demo has no Google Drive.
  if (await isDemoVisitor(user.id)) redirect("/connectors");

  return (
    <OnboardingPage
      connectHref={`/api/google/connect?next=${encodeURIComponent(next)}`}
      skipAction={withNext("/onboarding/skip", next)}
      invited={next.startsWith("/join/")}
    />
  );
}
