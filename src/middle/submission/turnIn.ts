import "server-only";
import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadMemberEmails } from "@/backend/snapshots/store";
import { storeFile } from "@/backend/storage/files";
import { isDemoProject } from "@/backend/submission/queries";
import { loadSubmission, saveSubmission } from "@/backend/submission/store";
import { findTaskProject, type TaskProject } from "@/backend/tasks/queries";
import { NOT_FOUND } from "@/middle/report/input/messages";
import { currentReport } from "@/middle/report/service";
import type { GapReason } from "@/middle/snapshots/changes";
import { gapReason } from "@/middle/snapshots/checkFile";
import { MAX_FILE_BYTES } from "@/middle/storage/limits";
import { aFewAtATime } from "./aFewAtATime";
import { openChecks } from "./checklist";
import { startClock, type Clock } from "./clock";
import { demoFiles, googleFiles, loadFinalFiles, type FileSource, type FinalFile } from "./fileSource";
import { loadChecklist } from "./loadChecklist";
import {
  ARCHIVED,
  askAbout,
  FILES_NOT_READ,
  NO_PDF,
  NO_REPORT,
  turnedInAlready,
  TURNING_IN_FAILED,
  type Concern,
} from "./messages";
import { removePdfs } from "./pdfs";
import { checkTeacherEmail } from "./teacherEmail";

// Turns a project in. Nothing changes for the group until the very last step.
// When something goes wrong before it, the new PDFs are removed again and the
// project simply stays open.

const FILES_AT_ONCE = 5;
// The host stops after 60 seconds. Saving, cleaning up and showing the page
// again need some of that.
const TIME_LIMIT_MS = 45_000;

export type TurnInRequest = {
  // The caller's own client, so the database decides what they may see.
  supabase: SupabaseClient;
  projectId: string;
  userId: string;
  // As it was typed.
  teacherEmail: string;
  // What the group knows about and still wants to turn in with.
  goAhead: readonly Concern[];
};

export type TurnInResult =
  | { outcome: "done" }
  // It isn't open any more, so the page is out of date.
  | { outcome: "closed"; message: string }
  | { outcome: "stopped"; message: string }
  | { outcome: "bad_email"; message: string }
  // The group decides: do something about these files first, or go ahead anyway.
  | { outcome: "ask"; about: Concern; message: string; files: { title: string; openUrl: string | null }[] };

export async function turnIn(request: TurnInRequest): Promise<TurnInResult> {
  const newPdfs: string[] = [];
  const clock = startClock(TIME_LIMIT_MS);
  let result: TurnInResult;

  try {
    result = await goThroughSteps(request, clock, newPdfs);
  } catch (error) {
    console.error("Turning in stopped:", error instanceof StopError ? error.cause : error);
    result = { outcome: "stopped", message: error instanceof StopError ? error.message : TURNING_IN_FAILED };
  } finally {
    clock.stop();
  }

  if (result.outcome !== "done") await removePdfs(newPdfs);
  return result;
}

async function goThroughSteps(
  { supabase, projectId, userId, teacherEmail, goAhead }: TurnInRequest,
  clock: Clock,
  newPdfs: string[],
): Promise<TurnInResult> {
  const project = await findTaskProject(supabase, projectId);
  if (!project?.members.some((member) => member.userId === userId)) return { outcome: "closed", message: NOT_FOUND };
  if (project.status !== "active") return whoWasFaster(project, userId);

  const email = checkTeacherEmail(teacherEmail, await loadMemberEmails(project.id));
  if (!email.ok) return { outcome: "bad_email", message: email.error };

  const source = (await isDemoProject(supabase, project.id)) ? demoFiles : googleFiles;
  const files = await loadFinalFiles(supabase, project.id);

  // The last words anybody typed, and who typed them.
  const gaps = await clock
    .inTime(() => aFewAtATime(files, FILES_AT_ONCE, source.takeLastCopy))
    .catch(stopWith(FILES_NOT_READ));

  if (!goAhead.includes("suggestions")) {
    const readable = files.filter((_, place) => gaps[place] === null);
    const answers = await clock
      .inTime(() => aFewAtATime(readable, FILES_AT_ONCE, source.hasSuggestions))
      .catch(stopWith(FILES_NOT_READ));
    const suggested = readable.filter((_, place) => answers[place]);
    if (suggested.length > 0) return ask("suggestions", suggested);
  }

  const report = await clock.inTime(() => currentReport(project.id)).catch(stopWith(NO_REPORT));

  const pdfs = await aFewAtATime([...files.entries()], FILES_AT_ONCE, async ([place, file]) => {
    const pdf = await savePdf(file, gaps[place], source, clock);
    if (pdf.storedFileId) newPdfs.push(pdf.storedFileId);
    return pdf;
  });
  const missing = files.filter((_, place) => pdfs[place].couldWorkLater);
  if (missing.length > 0 && !goAhead.includes("pdfs")) return ask("pdfs", missing);

  const checks = openChecks(await loadChecklist(supabase, project, userId, report));
  const isSaved = await save({
    projectId: project.id,
    userId,
    report: { ...report, openChecks: checks },
    files: files.map(({ id, title, kind }, place) => ({
      id,
      // The last copy may have found a new name.
      title: report.files.find((file) => file.id === id)?.title ?? title,
      kind,
      storedFileId: pdfs[place].storedFileId,
      problem: pdfs[place].problem,
    })),
    teacherEmail: email.email,
    newToken: randomBytes(32).toString("base64url"),
  });
  return isSaved ? { outcome: "done" } : whoWasFaster(project, userId);
}

type FinalPdf = {
  storedFileId: string | null;
  // Why there is none, in words for the group and the teacher.
  problem: string | null;
  couldWorkLater: boolean;
};

async function savePdf(file: FinalFile, gap: GapReason | null, source: FileSource, clock: Clock): Promise<FinalPdf> {
  // A file that nobody can open can't become a PDF either.
  if (gap) return { storedFileId: null, problem: NO_PDF[gap], couldWorkLater: false };

  let body: Uint8Array;
  try {
    body = await clock.inTime(() => source.makePdf(file));
  } catch (error) {
    const reason = gapReason(error);
    console.error(`No PDF of ${file.id}:`, error instanceof Error ? error.message : error);
    return { storedFileId: null, problem: NO_PDF[reason ?? "google_busy"], couldWorkLater: reason === null };
  }

  const storedFileId = await storeFile({
    userId: null,
    projectId: file.projectId,
    body,
    contentType: "application/pdf",
    quotaBytes: MAX_FILE_BYTES,
  });
  return { storedFileId, problem: null, couldWorkLater: false };
}

// The database's answer can get lost after it has saved everything. Then the
// new PDFs are in use, and removing them would leave the teacher with nothing.
async function save(input: Parameters<typeof saveSubmission>[0]): Promise<boolean> {
  try {
    return await saveSubmission(input);
  } catch (error) {
    const saved = await loadSubmission(input.projectId);
    const inUse = new Set(saved?.files.map((file) => file.storedFileId));
    if (input.files.some(({ storedFileId }) => storedFileId !== null && inUse.has(storedFileId))) return true;
    throw error;
  }
}

async function whoWasFaster(project: TaskProject, viewerId: string): Promise<TurnInResult> {
  if (project.status === "archived") return { outcome: "closed", message: ARCHIVED };
  const submission = await loadSubmission(project.id);
  const person = project.members.find(({ userId }) => userId === submission?.submittedBy);
  return {
    outcome: "closed",
    message: turnedInAlready(person ? { name: person.name, isViewer: person.userId === viewerId } : null),
  };
}

function ask(about: Concern, files: readonly FinalFile[]): TurnInResult {
  return {
    outcome: "ask",
    about,
    message: askAbout(about, files),
    files: files.map(({ title, openUrl }) => ({ title, openUrl })),
  };
}

// Stops everything. The message is for the person who pressed the button.
class StopError extends Error {}

function stopWith(message: string): (cause: unknown) => never {
  return (cause) => {
    throw new StopError(message, { cause });
  };
}
