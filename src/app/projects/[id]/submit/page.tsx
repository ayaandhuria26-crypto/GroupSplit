import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SubmitPage } from "@/frontend/submission/SubmitPage";
import { loadSubmitPage } from "@/middle/submission/page";

export const metadata: Metadata = { title: "Turn in · GroupSplit" };

// Turning in reads every file and saves a PDF of each, and it runs as part of this page.
export const maxDuration = 60;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await loadSubmitPage(id);
  if (!data) notFound();

  return <SubmitPage data={data} />;
}
