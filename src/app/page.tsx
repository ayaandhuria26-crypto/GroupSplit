import type { Metadata } from "next";
import { LandingPage } from "@/frontend/landing/LandingPage";
import { demoMode } from "@/middle/demo/password";

export const metadata: Metadata = { title: "GroupSplit · Group projects, with receipts" };

// "Try the demo" makes four accounts and a whole project.
export const maxDuration = 60;

// Made once, when the site is built, so it opens at once for everybody.
// next.config.ts sends people who are signed in to their projects.
export default function Home() {
  return <LandingPage demo={demoMode()} />;
}
