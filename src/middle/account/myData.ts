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
  class_joined: "Put the project in a class",
  class_left: "Took the project out of its class",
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
      "The photos and files you added. You can open them on the Files page of your project.",
      "Feedback you sent. The site can send it but can't read it back.",
      "The key to the Google files you picked, because it works like a password.",
      "The addresses we send your notifications to, because anyone who has one could try to use it.",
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
    messages: rows.messages
      .filter((row) => isMine(row.sender_id))
      .map((row) => ({
        project: projectName(row.project_id),
        where: row.task_id ? "Comment on a task" : "Group chat",
        message: row.body,
        at: row.sent_at,
      })),
    checkIns: rows.checkIns
      .filter((row) => isMine(row.user_id))
      .map((row) => ({
        project: projectName(row.project_id),
        whatYouDid: row.did,
        whatWasInTheWay: row.blockers,
        at: row.created_at,
      })),
    remindersYouGot: rows.reminders
      .filter((row) => isMine(row.to_id))
      .map((row) => ({
        project: projectName(row.project_id),
        from: row.type === "urgent" ? "A teammate" : "GroupSplit",
        answered: row.status === "answered",
        at: row.created_at,
      })),
    photosAndFilesYouAdded: rows.uploads
      .filter((row) => isMine(row.user_id))
      .map((row) => ({ project: projectName(row.project_id), name: row.title, about: row.about, at: row.created_at })),
    daysOff: rows.daysOff
      .filter((row) => isMine(row.user_id))
      .map((row) => ({
        project: projectName(row.project_id),
        day: row.day,
        reason: row.reason,
        confirmedByTeacher: row.confirmed_by !== null,
      })),
    // Without the teammate.
    daysYouWorkedTogether: rows.together
      .filter((row) => isMine(row.tagged_by) || isMine(row.tagged_user_id))
      .map((row) => ({
        project: projectName(row.project_id),
        day: row.section_ref,
        saidBy: isMine(row.tagged_by) ? "You" : "A teammate",
        confirmed: row.confirmed_at !== null,
      })),
    howItsGoing: rows.statuses
      .filter((row) => isMine(row.user_id))
      .map((row) => ({
        project: projectName(row.project_id),
        youSaid: row.kind === "stuck" ? "I'm stuck" : "I'm busy",
        note: row.note,
        until: row.until_day,
        at: row.set_at,
      })),
    meetingsYouAskedFor: rows.meetings
      .filter((row) => isMine(row.created_by))
      .map((row) => ({ project: projectName(row.project_id), about: row.topic, at: row.created_at })),
    whenYouSaidYouWereFree: rows.freeHours
      .filter((row) => isMine(row.user_id))
      .map((row) => ({
        project: projectName(row.meeting?.project_id ?? ""),
        meeting: row.meeting?.topic ?? null,
        // "2027-02-21T16" is the hour that starts at 4 PM, in New York time.
        hours: row.free,
        at: row.created_at,
      })),
    notificationsTurnedOnAt: rows.devices.filter((row) => isMine(row.user_id)).map((row) => row.created_at),
    classesYouTeach: rows.classes
      .filter((row) => isMine(row.teacher_id))
      .map((row) => ({ name: row.name, madeAt: row.created_at })),
  };
}
