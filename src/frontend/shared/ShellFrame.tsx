import Link from "next/link";
import type { ReactNode } from "react";
import { Logo, LogoMark } from "./Logo";
import { Page } from "./moves";
import { PageMain } from "./PageMain";

const PAGE_ID = "main-content";

// The outline of every page inside the app. Loading pages use it too, so
// nothing moves when the real page takes their place.
export function ShellFrame({
  nav,
  band,
  narrow = false,
  loading = false,
  children,
}: {
  nav: ReactNode;
  band: ReactNode;
  narrow?: boolean;
  loading?: boolean;
  children: ReactNode;
}) {
  return (
    <Page loading={loading}>
      <div className="flex min-h-dvh flex-col bg-background">
        {/* Out of sight until someone using the keyboard lands on it. */}
        <a
          href={`#${PAGE_ID}`}
          className="absolute top-2 left-4 z-30 flex min-h-11 -translate-y-20 items-center rounded-lg bg-background px-4 font-semibold text-foreground focus:translate-y-0"
        >
          Skip to the page
        </a>

        <header className="bg-band text-band-foreground">
          <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:gap-8 sm:px-8">
            <Link
              href="/projects"
              transitionTypes={["close-project"]}
              aria-label="GroupSplit, your projects"
              className="flex shrink-0 rounded-md"
            >
              <span className="hidden sm:flex"><Logo /></span>
              <LogoMark className="h-9 w-9 sm:hidden" />
            </Link>
            {nav}
          </div>
        </header>

        <PageMain id={PAGE_ID}>
          <div className="relative bg-band text-band-foreground">
            <div className="band-content mx-auto max-w-6xl px-4 sm:px-8">{band}</div>
          </div>
          <div className="page-content mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-8 sm:py-10">
            {narrow ? <div className="max-w-2xl">{children}</div> : children}
          </div>
        </PageMain>
      </div>
    </Page>
  );
}
