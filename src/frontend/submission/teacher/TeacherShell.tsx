import Link from "next/link";
import type { ReactNode } from "react";
import { SiteFooter } from "@/frontend/info/SiteFooter";
import { Logo } from "@/frontend/shared/Logo";
import { PageTitle } from "@/frontend/shared/PageTitle";

// The outline of the teacher's page. Most teachers have never seen this site,
// so there is no menu. The logo leads to the front page, which explains it.
export function TeacherShell({
  title,
  lead,
  actions,
  children,
}: {
  title: ReactNode;
  lead: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-band text-band-foreground">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4 sm:px-8 print:h-auto print:px-0">
          <Link href="/" aria-label="GroupSplit home" className="flex rounded-md">
            <Logo />
          </Link>
          {/* On screen, the footer says this. */}
          <p className="hidden text-sm text-muted print:block">
            A student research project. It shows evidence and never gives a grade.
          </p>
        </div>
      </header>

      <main className="flex-1">
        <div className="bg-band text-band-foreground">
          <div className="mx-auto max-w-6xl px-4 sm:px-8 print:px-0">
            <PageTitle title={title} lead={lead} actions={actions} />
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-14 print:p-0">{children}</div>
      </main>

      <div className="print:hidden">
        <SiteFooter />
      </div>
    </div>
  );
}
