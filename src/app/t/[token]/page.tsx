import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TakenBackPage } from "@/frontend/submission/teacher/LinkMessages";
import { TeacherPage } from "@/frontend/submission/teacher/TeacherPage";
import { firstParam } from "@/middle/auth/redirects";
import { loadTeacherLink } from "@/middle/submission/teacherLink";

type PageProps = {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ download?: string | string[] }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { token } = await params;
  const link = await loadTeacherLink(token);
  const name = link?.state === "turned_in" ? link.page.projectName : link?.projectName;

  return {
    title: `${name ?? "Link not found"} · GroupSplit`,
    // Whoever has the address of this page can read it, so it has to stay out of
    // search engines, and other sites must never get to know it.
    robots: { index: false, follow: false, noarchive: true },
    referrer: "same-origin",
  };
}

export default async function Page({ params, searchParams }: PageProps) {
  const [{ token }, { download }] = await Promise.all([params, searchParams]);
  const link = await loadTeacherLink(token);

  if (!link) notFound();
  if (link.state === "taken_back") return <TakenBackPage projectName={link.projectName} />;
  return <TeacherPage page={link.page} downloadFailed={firstParam(download) === "failed"} />;
}
