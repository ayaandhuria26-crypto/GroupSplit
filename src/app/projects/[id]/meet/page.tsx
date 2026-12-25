import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MeetPage } from "@/frontend/meetings/MeetPage";
import { loadMeetPage } from "@/middle/meetings/load";

export const metadata: Metadata = { title: "Find a time to meet · GroupSplit" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await loadMeetPage(id);
  if (!data) notFound();

  return <MeetPage data={data} />;
}
