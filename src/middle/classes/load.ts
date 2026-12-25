import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { listAppliedDeductions } from "@/backend/classes/deductions";
import {
  findClass,
  findProjectClass,
  listClasses,
  listClassProjects,
  listTurnedIn,
  type ClassProject,
  type SchoolClass,
} from "@/backend/classes/queries";
import { listDaysOff } from "@/backend/daysOff/queries";
import type { ProjectStatus } from "@/backend/projects/queries";
import { loadPeopleNames } from "@/backend/report/names";
import { loadSubmission } from "@/backend/submission/store";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { listUploads } from "@/backend/uploads/queries";
import { requireUser } from "@/middle/auth/session";
import { isDemoVisitor } from "@/middle/google/driveConnection";
import { daysOffView, type DayOffView } from "@/middle/daysOff/view";
import { schoolDay } from "@/middle/projects/schoolDay";
import { isUuid } from "@/middle/projects/validation";
import { currentReport } from "@/middle/report/service";
import type { ReportView } from "@/middle/report/types";
import { viewReport } from "@/middle/report/views";
import { loadTurnedIn, type TeacherPageData } from "@/middle/submission/teacherLink";
import { uploadsPath } from "@/middle/uploads/open";
import { uploadViews, type UploadView } from "@/middle/uploads/view";
import { classPath, classProjectPath, CLASSES_PATH } from "./address";
import { deductionViews, type DeductionView } from "./deductions";
import { groupRows, type GroupRow } from "./groups";
import { presetOf } from "./presets";

export type ClassesPageData = {
  classes: { id: string; name: string; projectCount: number }[];
  // In the demo nobody can make one.
  isDemo: boolean;
};

export async function loadClassesPage(): Promise<ClassesPageData> {
  const user = await requireUser(CLASSES_PATH);
  const [classes, isDemo] = await Promise.all([
    listClasses(await createSupabaseServerClient(), user.id),
    isDemoVisitor(user.id),
  ]);
  return { classes, isDemo };
}

export type ClassPageData = { id: string; name: string; code: string; presetId: string; groups: GroupRow[] };

// Null means "not found or not yours"; the page shows the same 404 for both.
export async function loadClassPage(classId: string): Promise<ClassPageData | null> {
  const user = await requireUser(classPath(classId));
  if (!isUuid(classId)) return null;

  const supabase = await createSupabaseServerClient();
  const found = await findClass(supabase, user.id, classId);
  if (!found) return null;

  const projects = await listClassProjects(classId);
  const turnedIn = await listTurnedIn(projects.filter(({ status }) => status !== "active").map(({ id }) => id));
  return {
    id: found.id,
    name: found.name,
    code: found.code,
    presetId: presetOf(found.weights).id,
    groups: groupRows(projects, turnedIn, schoolDay(new Date())),
  };
}

export type ClassProjectData = {
  classId: string;
  className: string;
  projectId: string;
  projectName: string;
  status: ProjectStatus;
  dueDate: string | null;
  done: number;
  total: number;
  daysOff: DayOffView[];
  work:
    | { state: "turned_in"; page: TeacherPageData; deductions: DeductionView[] }
    // The view is null when the report can't be worked out right now.
    | { state: "open"; view: ReportView | null; uploads: UploadView[] };
};

export async function loadClassProject(classId: string, projectId: string): Promise<ClassProjectData | null> {
  const user = await requireUser(classProjectPath(classId, projectId));
  const supabase = await createSupabaseServerClient();
  const found = await findTaughtProject(supabase, user.id, classId, projectId);
  if (!found) return null;

  const { schoolClass, project } = found;
  const [submission, daysOff] = await Promise.all([loadSubmission(projectId), listDaysOff(supabase, projectId)]);
  const isTurnedIn = project.status !== "active" && submission !== null && submission.takenBackAt === null;

  return {
    classId,
    className: schoolClass.name,
    projectId,
    projectName: project.name,
    status: project.status,
    dueDate: project.dueDate,
    done: project.tasks.filter((task) => task.isDone).length,
    total: project.tasks.length,
    daysOff: daysOffView(daysOff, project.members),
    work: isTurnedIn
      ? await turnedInWork()
      : { state: "open", view: await openReport(projectId), uploads: await openUploads() },
  };

  async function turnedInWork(): Promise<ClassProjectData["work"]> {
    if (!submission) throw new Error("There is no submission");
    const { name, dueDate } = project;
    const [page, applied] = await Promise.all([
      loadTurnedIn(submission, { name, className: schoolClass.name, dueDate, isDemo: false }, "teacher"),
      listAppliedDeductions(projectId, submission.submittedAt),
    ]);
    return { state: "turned_in", page, deductions: deductionViews(page.report, applied) };
  }

  async function openUploads(): Promise<UploadView[]> {
    return uploadViews(await listUploads(supabase, projectId), project.members, null, uploadsPath(projectId));
  }
}

// A project of one of this teacher's own classes, or null.
export async function findTaughtProject(
  supabase: SupabaseClient,
  teacherId: string,
  classId: string,
  projectId: string,
): Promise<{ schoolClass: SchoolClass; project: ClassProject } | null> {
  if (!isUuid(classId) || !isUuid(projectId)) return null;
  const schoolClass = await findClass(supabase, teacherId, classId);
  const project = schoolClass && (await listClassProjects(classId)).find(({ id }) => id === projectId);
  return schoolClass && project ? { schoolClass, project } : null;
}

async function openReport(projectId: string): Promise<ReportView | null> {
  try {
    const report = await currentReport(projectId);
    return viewReport(report, await loadPeopleNames(report.members), { as: "teacher" });
  } catch (error) {
    console.error("The report could not be shown:", error instanceof Error ? error.message : error);
    return null;
  }
}

// The pages of a group are for the group. Its teacher has a page of their own.
export async function sendTeacherToClass(supabase: SupabaseClient, projectId: string, userId: string): Promise<void> {
  const found = await findProjectClass(supabase, projectId);
  if (found?.teacherId === userId) redirect(classProjectPath(found.id, projectId));
}
