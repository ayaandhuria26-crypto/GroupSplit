import type { Metadata } from "next";
import { DashboardPage } from "@/frontend/projects/DashboardPage";
import { loadDashboard } from "@/middle/projects/service";

export const metadata: Metadata = { title: "Your projects · GroupSplit" };

export default async function Page() {
  const dashboard = await loadDashboard();
  return <DashboardPage dashboard={dashboard} />;
}
