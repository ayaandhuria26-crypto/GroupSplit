import type { Metadata } from "next";
import { InvalidInvitePage, JoinConfirmPage } from "@/frontend/projects/JoinPages";
import { requireUser } from "@/middle/auth/session";
import { normalizeInviteCode } from "@/middle/projects/invite";

export const metadata: Metadata = { title: "Join a project · GroupSplit" };

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const { code: rawCode } = await params;
  const code = normalizeInviteCode(safeDecode(rawCode));

  await requireUser(`/join/${code ?? encodeURIComponent(rawCode)}`);

  return code ? <JoinConfirmPage code={code} /> : <InvalidInvitePage />;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
