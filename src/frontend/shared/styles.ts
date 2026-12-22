// Shared class lists so buttons and inputs look the same on every screen.

export const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-5 py-3 font-medium text-accent-foreground " +
  "transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
  "disabled:cursor-not-allowed disabled:opacity-60";

export const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-surface px-5 py-3 font-medium " +
  "transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent " +
  "disabled:cursor-not-allowed disabled:opacity-60";

export const textInput =
  "w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-base " +
  "focus:border-accent focus:outline-2 focus:outline-offset-0 focus:outline-accent/30 " +
  "aria-invalid:border-red-500";

export const fieldError = "mt-1.5 text-sm text-red-600 dark:text-red-400";

export const errorBanner =
  "rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 " +
  "dark:border-red-900 dark:bg-red-950/50 dark:text-red-200";
