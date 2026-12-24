import Link from "next/link";
import type { ReactNode } from "react";
import { Logo, LogoMark } from "@/frontend/shared/Logo";

// For pages outside the app itself (sign-in, first setup, not found): a
// coloured panel with the logo beside the content.
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col lg:grid lg:grid-cols-[2fr_3fr]">
      <header className="relative overflow-hidden bg-band px-4 py-5 text-band-foreground sm:px-8 lg:py-8">
        <Link href="/" aria-label="GroupSplit home" className="relative z-10 inline-block rounded-md">
          <Logo />
        </Link>
        <LogoMark className="absolute -bottom-24 -left-24 hidden h-[42rem] w-[42rem] lg:block" />
      </header>
      <main className="flex flex-1 flex-col justify-center px-4 py-12 sm:px-8 lg:px-20">
        <div className="mx-auto w-full max-w-xl lg:mx-0">{children}</div>
      </main>
    </div>
  );
}
