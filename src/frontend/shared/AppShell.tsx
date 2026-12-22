import Link from "next/link";
import type { ReactNode } from "react";
import { loadShellViewer } from "@/middle/projects/service";

const NAV_LINKS = [
  { href: "/projects", label: "Projects" },
  { href: "/connectors", label: "Connectors" },
] as const;

export async function AppShell({ children }: { children: ReactNode }) {
  const viewer = await loadShellViewer();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-8">
          <Link href="/projects" className="text-lg font-semibold tracking-tight">
            GroupSplit
          </Link>

          {viewer && (
            <nav aria-label="Main" className="order-last flex w-full gap-1 sm:order-none sm:w-auto">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="rounded-md px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-accent-soft hover:text-foreground"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          )}

          <div className="ml-auto flex items-center gap-3">
            {viewer ? (
              <>
                <span className="hidden max-w-48 truncate text-sm text-muted sm:inline" title={viewer.name}>
                  {viewer.name}
                </span>
                <form action="/auth/signout" method="post">
                  <button
                    type="submit"
                    className="rounded-md border border-border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-accent-soft"
                  >
                    Sign out
                  </button>
                </form>
              </>
            ) : (
              <span className="rounded-full border border-border px-3 py-1 text-xs font-medium text-muted">
                Research prototype
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-8 sm:py-10">{children}</main>
    </div>
  );
}
