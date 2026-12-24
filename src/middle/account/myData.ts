import type { OwnRows } from "@/backend/account/queries";
import type { SessionUser } from "@/middle/auth/session";
import { fileKind, fileKindLabel, linkedFileUrl } from "@/middle/files/rules";
import type { DriveStatus } from "@/middle/google/driveConnection";

const SIZES = { S: "Small", M: "Medium", L: "Large" };
const STATUSES = { todo: "To do", doing: "Doing", done: "Done" };

const EDITS: Record<string, string> = {
  edit: "Changed the text",
  format_edit: "Changed the file, but not its text",
  before_tracking: "Edited the file before it was linked",
};

const TASK_CHANGES: Record<string, string> = {
  task_reassigned: "Changed who does a task",
  task_reopened: "Reopened a finished task",
  task_deleted: "Deleted a task",
  project_submitted: "Turned in the project",
  project_taken_back: "Took the project back",
};

export type MyData = ReturnType<typeof buildMyData>;

// Turns someone's database rows into the file they download. Only the fields
// written out below end up in it, so ids and teammates stay out.
export function buildMyData({
  user,
  rows,
  drive,
  now,
}: {
  user: SessionUser;
  rows: OwnRows;
  drive: DriveStatus;
  now: Date;
}) {
  // The queries already ask for one person's rows. Checking again here means a
  // mistake in a query can't put a teammate in the file.
  const isMine = (personId: string | null) => personId === user.id;

  const memberships = rows.memberships.filter((row) => isMine(row.user_id));
  const projectNames = new Map(memberships.map((row) => [row.project_id, row.project.name]));
  const projectName = (id: string) => projectNames.get(id) ?? "A project you're no longer in";

  return {
    about: "This is what GroupSplit keeps about you. Your teammates' names, emails and work are left out.",
    madeAt: now.toISOString(),
    notInThisFile: [
      "Saved copies of linked files, and the report. They hold your whole group's writing. The files are in Google Drive, and you can print the report in your project.",
      "The points your teammates gave you. Those are private.",
      "Feedback you sent. The site can send it but can't read it back.",
      "The key to the Google files you picked, because it works like a password.",
      "The ID number and picture link Google sends when you sign in.",
      "If someone removed you from a project: that they did, and when. Only the person who started it can see that.",
    ],
    you: {
      name: rows.profile?.name ?? null,
      email: user.email,
      accountType: rows.profile?.role ?? null,
      firstSignedInAt: rows.profile?.created_at ?? null,
    },
    googleDrive: {
      connected: drive.connected,
      connectedAt: drive.connected ? drive.connectedAt.toISOString() : null,
    },
    projects: memberships.map((row) => ({
      name: row.project.name,
      class: row.project.class_name,
      dueDate: row.project.due_date,
      status: row.project.status,
      startedByYou: isMine(row.project.created_by),
      joinedAt: row.joined_at,
    })),
    tasks: rows.tasks
      .filter((row) => isMine(row.owner_id))
      .map((row) => ({
        project: projectName(row.project_id),
        title: row.title,
        details: row.description,
        size: SIZES[row.size],
        status: STATUSES[row.status],
        dueDate: row.due_date,
        addedAt: row.created_at,
        finishedAt: row.completed_at,
      })),
    linkedFiles: rows.files
      .filter((row) => isMine(row.linked_by))
      .map((row) => {
        const kind = fileKind(row.mime_type);
        return {
          project: projectName(row.project_id),
          title: row.title,
          type: fileKindLabel(kind),
          link: linkedFileUrl(kind, row.external_id),
          linkedAt: row.linked_at,
        };
      }),
    edits: rows.edits
      .filter((row) => isMine(row.user_id))
      .map((row) => ({
        project: projectName(row.project_id),
        file: row.file?.title ?? null,
        what: EDITS[row.type] ?? row.type,
        at: row.occurred_at,
        // The size of an edit from before the file was linked isn't known.
        charactersChanged: row.type === "before_tracking" ? null : row.size_of_change,
      })),
    changesToTasks: rows.taskChanges
      .filter((row) => isMine(row.actor_id))
      .map((row) => ({
        project: projectName(row.project_id),
        task: row.details.title ?? null,
        what: TASK_CHANGES[row.action] ?? row.action,
        at: row.created_at,
      })),
    // Without the teammate each number was for.
    pointsYouGave: [...Map.groupBy(rows.ratings.filter((row) => isMine(row.rater_id)), (row) => row.project_id)].map(
      ([projectId, given]) => ({
        project: projectName(projectId),
        points: given.map((row) => row.points).sort((a, b) => b - a),
        at: given[0].created_at,
      }),
    ),
    commentsOnReports: rows.comments
      .filter((row) => isMine(row.user_id))
      .map((row) => ({ project: projectName(row.project_id), comment: row.body, at: row.created_at })),
    reportsYouConfirmed: rows.confirmations
      .filter((row) => isMine(row.user_id))
      .map((row) => ({
        project: projectName(row.project_id),
        yourPercentThen: row.shares[user.id] ?? null,
        at: row.confirmed_at,
      })),
  };
}
