import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LandingPage } from "@/frontend/landing/LandingPage";
import { getSessionUser } from "@/middle/auth/session";

export const metadata: Metadata = { title: "GroupSplit · Group projects, with receipts" };

export default async function Home() {
  if (await getSessionUser()) redirect("/projects");
  return <LandingPage />;
}
