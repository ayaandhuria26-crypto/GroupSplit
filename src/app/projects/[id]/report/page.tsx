import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReportPage } from "@/frontend/report/ReportPage";
import { loadReportPage } from "@/middle/report/page";

export const metadata: Metadata = { title: "Report · GroupSplit" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await loadReportPage(id);
  if (!data) notFound();

  return <ReportPage data={data} />;
}
