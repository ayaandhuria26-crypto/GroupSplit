import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClassPage } from "@/frontend/classes/ClassPage";
import { loadClassPage } from "@/middle/classes/load";

export const metadata: Metadata = { title: "Class · GroupSplit" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const data = await loadClassPage((await params).id);
  if (!data) notFound();
  return <ClassPage data={data} />;
}
