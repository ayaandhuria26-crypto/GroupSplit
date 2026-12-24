"use client";

import { useEffect, useTransition } from "react";
import { AuthShell } from "@/frontend/auth/AuthShell";
import { primaryButton, secondaryButton, textLink } from "./styles";

// Works without the database, because that may be the very thing that failed.
export function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const [trying, startTrying] = useTransition();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <AuthShell>
      <h1 className="display text-4xl sm:text-5xl">Something went wrong</h1>
      <p className="mt-4 text-lg text-muted">
        This page didn&rsquo;t load. Everything you had already saved is still there. Check your internet connection, then
        try again.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={() => startTrying(() => retry())} disabled={trying} className={primaryButton}>
          {trying ? "Trying again…" : "Try again"}
        </button>
        {/* A full page load, in case the problem is in the app itself. */}
        <a href="/projects" className={secondaryButton}>
          Back to your projects
        </a>
      </div>
      <p className="mt-6 text-muted">
        Still not working? The problem may be on our side, so wait a few minutes. If it goes on,{" "}
        <a href="/feedback" className={textLink}>
          tell us what happened
        </a>
        .
      </p>
    </AuthShell>
  );
}
