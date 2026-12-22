import Link from "next/link";

// Narrow centered layout shared by sign-in, onboarding and connectors.
export function AuthShell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <main className="mx-auto flex min-h-dvh flex-col px-4 py-10 sm:px-8">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          GroupSplit
        </Link>
      </header>
      <div className={`mx-auto mt-12 w-full ${wide ? "max-w-2xl" : "max-w-md"} sm:mt-20`}>{children}</div>
    </main>
  );
}

export function Notice({ tone, children }: { tone: "error" | "success" | "info"; children: React.ReactNode }) {
  const styles = {
    error: "border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100",
    success: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100",
    info: "border-border bg-accent-soft text-foreground",
  }[tone];

  return (
    <p role={tone === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${styles}`}>
      {children}
    </p>
  );
}

export const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-5 py-3 font-medium text-accent-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-border px-5 py-3 font-medium hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
