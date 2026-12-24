import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeftIcon } from "./icons";

// The usual contents of the band: a title, one line under it and the page's
// main buttons.
export function PageTitle({ title, lead, actions, back }: { title: ReactNode; lead?: ReactNode; actions?: ReactNode; back?: BackTarget }) {
  return (
    <div className="pt-6 pb-8 sm:pt-10 sm:pb-10">
      {back && <BackLink {...back} />}
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="display text-4xl break-words sm:text-5xl">{title}</h1>
          {lead && <p className="mt-3 max-w-2xl text-lg text-band-muted">{lead}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-col gap-2 sm:flex-row">{actions}</div>}
      </div>
    </div>
  );
}

type BackTarget = { href: string; label: string };

export function BackLink({ href, label, move = "back" }: BackTarget & { move?: string }) {
  return (
    <Link
      href={href}
      transitionTypes={[move]}
      className="mb-3 inline-flex min-h-8 items-center gap-1.5 text-sm font-semibold text-band-muted hover:text-band-foreground print:hidden"
    >
      <ArrowLeftIcon className="h-4 w-4" />
      {label}
    </Link>
  );
}
