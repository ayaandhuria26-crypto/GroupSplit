import type { ReactNode } from "react";
import { LastActions, LastFolders, LastLead, LastTitle } from "@/frontend/projects/dashboard/LastDashboard";
import { LoadingNav } from "./AccountMenu";
import { PageTitle } from "./PageTitle";
import { PlaceholderBlock, PlaceholderText, PlaceholderTitle } from "./Placeholder";
import { ShellFrame } from "./ShellFrame";

// A page's outline while its data loads, so nothing jumps when it arrives.
// Titles that are always the same can be shown straight away.
export function LoadingPage({
  title = <PlaceholderTitle>Page title</PlaceholderTitle>,
  lead = <PlaceholderText>One or two lines about what this page is for.</PlaceholderText>,
  back,
  actions,
  narrow,
  children,
}: {
  title?: ReactNode;
  lead?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
  narrow?: boolean;
  children?: ReactNode;
}) {
  return (
    <ShellFrame
      nav={<LoadingNav />}
      band={<PageTitle title={title} lead={lead} back={back} actions={actions} />}
      narrow={narrow}
      loading
    >
      <p role="status" className="sr-only">
        Loading…
      </p>
      {children ?? (
        <>
          <PlaceholderBlock className="h-40" />
          <PlaceholderBlock className="mt-6 h-40" />
        </>
      )}
    </ShellFrame>
  );
}

export function DashboardLoading() {
  return (
    <LoadingPage title={<LastTitle />} lead={<LastLead />} actions={<LastActions />}>
      <LastFolders />
    </LoadingPage>
  );
}
