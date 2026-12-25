import type { Metadata } from "next";
import { DashboardPage } from "@/frontend/projects/DashboardPage";
import { loadDashboard } from "@/middle/projects/dashboard";
import { doneMessage } from "@/middle/projects/settings/messages";

export const metadata: Metadata = { title: "Your projects · GroupSplit" };

export default async function Page({ searchParams }: { searchParams: Promise<{ done?: string | string[] }> }) {
  const [dashboard, { done }] = await Promise.all([loadDashboard(), searchParams]);
  return <DashboardPage dashboard={dashboard} done={doneMessage(typeof done === "string" ? done : undefined)} />;
}
