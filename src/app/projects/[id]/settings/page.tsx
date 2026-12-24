import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProjectSettingsPage } from "@/frontend/projects/settings/ProjectSettingsPage";
import { loadProjectSettings } from "@/middle/projects/settings/load";
import { doneMessage, failedMessage } from "@/middle/projects/settings/messages";

export const metadata: Metadata = { title: "Settings · GroupSplit" };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ done?: string | string[]; error?: string | string[] }>;
}) {
  const { id } = await params;
  const { done, error } = await searchParams;

  const settings = await loadProjectSettings(id);
  if (!settings) notFound();

  return (
    <ProjectSettingsPage
      settings={settings}
      done={doneMessage(typeof done === "string" ? done : undefined, settings.status)}
      error={failedMessage(typeof error === "string" ? error : undefined)}
    />
  );
}
