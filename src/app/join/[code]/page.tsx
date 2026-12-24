import type { Metadata } from "next";
import { InvalidInvitePage, JoinConfirmPage } from "@/frontend/projects/JoinPages";
import { requireUser } from "@/middle/auth/session";
import { findInviteCode } from "@/middle/projects/invite";
import { loadShellViewer } from "@/middle/projects/viewer";

export const metadata: Metadata = { title: "Join a project · GroupSplit" };

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code: rawCode } = await params;
  const code = findInviteCode(safeDecode(rawCode));
  // Signing in wouldn't repair a broken link, so say it right away.
  if (!code) return <InvalidInvitePage />;

  await requireUser(`/join/${code}`);
  const viewer = await loadShellViewer();
  return <JoinConfirmPage code={code} viewerName={viewer?.name} />;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
