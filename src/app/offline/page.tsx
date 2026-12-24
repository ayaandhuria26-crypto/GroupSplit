import type { Metadata } from "next";
import { AuthShell } from "@/frontend/auth/AuthShell";
import { primaryButton } from "@/frontend/shared/styles";

export const metadata: Metadata = { title: "You’re offline · GroupSplit" };

// Shown in place of any page that can't load without internet. public/sw.js
// keeps a copy of it, so it must never show anything that belongs to a person.
export default function Page() {
  return (
    <AuthShell>
      <h1 className="display text-4xl sm:text-5xl">You&rsquo;re offline</h1>
      <p className="mt-4 text-lg text-muted">
        GroupSplit needs the internet to open this page. Check your Wi-Fi, then try again. Everything you had already saved
        is still there.
      </p>
      {/* An empty address loads the page they were trying to open, even without scripts. */}
      <a href="" className={`${primaryButton} mt-8 w-full sm:w-auto`}>
        Try again
      </a>
    </AuthShell>
  );
}
