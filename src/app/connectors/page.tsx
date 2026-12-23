import type { Metadata } from "next";
import { ConnectorsPage, type DriveStatusView } from "@/frontend/connectors/ConnectorsPage";
import { firstParam } from "@/middle/auth/redirects";
import { requireUser } from "@/middle/auth/session";
import { connectionHealth } from "@/middle/google/connectionAge";
import { getDriveStatus } from "@/middle/google/driveConnection";

export const metadata: Metadata = { title: "Connectors · GroupSplit" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

export default async function Connectors({ searchParams }: Props) {
  const user = await requireUser("/connectors");
  const status = await getDriveStatus(user.id);

  const drive: DriveStatusView = status.connected
    ? { connected: true, connectedAt: dateFormat.format(status.connectedAt), health: connectionHealth(status.connectedAt) }
    : { connected: false };

  return (
    <ConnectorsPage
      drive={drive}
      notice={firstParam((await searchParams).drive)}
      connectHref="/api/google/connect"
      disconnectAction="/api/google/disconnect"
      signOutAction="/auth/signout"
    />
  );
}
