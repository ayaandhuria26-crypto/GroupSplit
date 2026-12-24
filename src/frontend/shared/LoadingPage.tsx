import type { ReactNode } from "react";
import { LoadingNav } from "./AccountMenu";
import { PageTitle } from "./PageTitle";
import { PlaceholderBlock, PlaceholderText, PlaceholderTitle } from "./Placeholder";
import { ShellFrame } from "./ShellFrame";
import { sectionHeading } from "./styles";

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
  const button = "h-12 rounded-lg bg-current/10 motion-safe:animate-pulse";

  return (
    <LoadingPage
      title={<PlaceholderTitle>Hi, somebody</PlaceholderTitle>}
      lead={<PlaceholderText>You have 3 open tasks.</PlaceholderText>}
      actions={
        <>
          <span aria-hidden="true" className={`${button} sm:w-40`} />
          <span aria-hidden="true" className={`${button} sm:w-44`} />
        </>
      }
    >
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div>
          <p className={sectionHeading}>
            <PlaceholderText>Projects</PlaceholderText>
          </p>
          <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
            <FolderPlaceholder />
            <FolderPlaceholder />
          </div>
        </div>
        <PlaceholderBlock className="h-72" />
      </div>
    </LoadingPage>
  );
}

function FolderPlaceholder() {
  return (
    <div aria-hidden="true" className="motion-safe:animate-pulse">
      <div className="h-9 w-28 rounded-t-xl bg-surface" />
      <div className="h-52 rounded-xl rounded-tl-none bg-surface" />
    </div>
  );
}
