import type { Metadata } from "next";
import { ConnectorsPage } from "@/frontend/connectors/ConnectorsPage";
import { firstParam, safeNextPath } from "@/middle/auth/redirects";
import { requireUser } from "@/middle/auth/session";
import { loadOwnFiles } from "@/middle/files/service";
import { isDemoVisitor, loadDriveView } from "@/middle/google/driveConnection";

export const metadata: Metadata = { title: "Connectors · GroupSplit" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Connectors({ searchParams }: Props) {
  const user = await requireUser("/connectors");
  const [query, isDemo, drive, files] = await Promise.all([
    searchParams,
    isDemoVisitor(user.id),
    loadDriveView(user.id),
    loadOwnFiles(user.id),
  ]);

  // Set when a connect attempt failed, so trying again returns to where it began.
  const next = safeNextPath(firstParam(query.next), "/connectors");

  return (
    <ConnectorsPage
      isDemo={isDemo}
      drive={drive}
      files={files}
      notice={firstParam(query.drive)}
      connectHref={`/api/google/connect?next=${encodeURIComponent(next)}`}
      backHref={next === "/connectors" ? null : next}
      disconnectAction="/api/google/disconnect"
    />
  );
}
