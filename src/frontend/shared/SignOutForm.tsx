"use client";

import type { ReactNode } from "react";

const LONGEST_WAIT_MS = 1500;

// Signs out. School laptops are shared, so notifications for the person who
// leaves are turned off in this browser first.
export function SignOutForm({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <form
      action="/auth/signout"
      method="post"
      className={className}
      onSubmit={(event) => {
        if (!("serviceWorker" in navigator)) return;
        event.preventDefault();
        const form = event.currentTarget;
        const patience = new Promise((done) => setTimeout(done, LONGEST_WAIT_MS));
        void Promise.race([forgetDevice(), patience]).finally(() => form.submit());
      }}
    >
      {children}
    </form>
  );
}

async function forgetDevice(): Promise<void> {
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    await (await registration?.pushManager?.getSubscription())?.unsubscribe();
  } catch {
    // Signing out matters more.
  }
}
