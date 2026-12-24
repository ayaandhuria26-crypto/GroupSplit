import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/frontend/shared/Logo";
import { PageTitle } from "@/frontend/shared/PageTitle";
import { SiteFooter } from "./SiteFooter";
import "./info.css";

// For pages anyone can read, signed in or not.
export function InfoShell({
  title,
  lead,
  signedIn,
  children,
}: {
  title: string;
  lead: ReactNode;
  signedIn: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-band text-band-foreground">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-8">
          <Link href={signedIn ? "/projects" : "/"} aria-label="GroupSplit home" className="flex rounded-md">
            <Logo />
          </Link>
          <Link
            href={signedIn ? "/projects" : "/signin"}
            className="-mr-2 flex min-h-11 items-center rounded-md px-2 font-semibold hover:underline"
          >
            {signedIn ? "Your projects" : "Sign in"}
          </Link>
        </div>
      </header>

      <main className="flex-1">
        <div className="bg-band text-band-foreground">
          <div className="mx-auto max-w-6xl px-4 sm:px-8">
            <PageTitle title={title} lead={lead} />
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-14">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}
