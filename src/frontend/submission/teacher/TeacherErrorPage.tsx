"use client";

import { useEffect, useTransition } from "react";
import { AuthShell } from "@/frontend/auth/AuthShell";
import { primaryButton } from "@/frontend/shared/styles";

// The usual error page sends people back to their projects, and a teacher has none.
export function TeacherErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const [trying, startTrying] = useTransition();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <AuthShell>
      <h1 className="display text-4xl sm:text-5xl">Something went wrong</h1>
      <p className="mt-4 text-lg text-muted">
        This page didn&rsquo;t load. The link is fine, and what the group turned in is still there. Check your internet
        connection, or try again in a few minutes.
      </p>
      <button
        type="button"
        onClick={() => startTrying(() => retry())}
        disabled={trying}
        className={`${primaryButton} mt-8 self-start`}
      >
        {trying ? "Trying again…" : "Try again"}
      </button>
    </AuthShell>
  );
}
