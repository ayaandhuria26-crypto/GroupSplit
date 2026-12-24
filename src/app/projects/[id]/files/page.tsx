import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FilesPage } from "@/frontend/files/FilesPage";
import { isUnlinkFailure, unlinkFailureMessage } from "@/middle/files/rules";
import { loadFilesPage } from "@/middle/files/service";

export const metadata: Metadata = { title: "Linked files · GroupSplit" };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const data = await loadFilesPage(id);
  if (!data) notFound();

  const unlinkError = query.unlink_error;
  const notice = isUnlinkFailure(unlinkError)
    ? { tone: "error" as const, text: unlinkFailureMessage(unlinkError) }
    : query.unlinked === "1"
      ? { tone: "info" as const, text: "File unlinked. It’s still in Google Drive." }
      : undefined;

  return <FilesPage data={data} notice={notice} />;
}
