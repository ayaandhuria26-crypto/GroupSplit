import "server-only";
import { countComments, listMessages, listUnread } from "@/backend/chat/queries";
import { createSupabaseServerClient } from "@/backend/supabase/server";
import { findTaskProject, listProjectTasks } from "@/backend/tasks/queries";
import { requireUser } from "@/middle/auth/session";
import { isUuid } from "@/middle/projects/validation";
import { chatHref } from "./address";
import { conversations, messageViews, type Conversation, type MessageView } from "./view";

export type ChatPageData = {
  projectId: string;
  projectName: string;
  isOpen: boolean;
  // Null for the chat of the whole group.
  task: { id: string; title: string } | null;
  conversations: Conversation[];
  viewerId: string;
  // Oldest first, like everywhere else.
  members: { userId: string; name: string }[];
  // Oldest first.
  messages: MessageView[];
  // How many messages to ask for to see older ones. Null when this is all.
  showMore: number | null;
};

const PAGE = 100;
const MOST = 1000;

// From the address (?show=200).
export function parseShown(show: unknown): number {
  const count = Number(show);
  return Number.isInteger(count) && count > PAGE ? Math.min(count, MOST) : PAGE;
}

// Null means "not found or not yours"; the page shows the same 404 for both.
export async function loadChatPage(projectId: string, taskId: string | null, shown: number): Promise<ChatPageData | null> {
  const user = await requireUser(chatHref(projectId, taskId));
  if (!isUuid(projectId) || (taskId !== null && !isUuid(taskId))) return null;

  const supabase = await createSupabaseServerClient();
  const [project, tasks, comments, unread, messages] = await Promise.all([
    findTaskProject(supabase, projectId),
    listProjectTasks(supabase, projectId),
    countComments(supabase, projectId),
    listUnread(supabase, projectId, user.id),
    listMessages(supabase, projectId, taskId, shown),
  ]);
  if (!project?.members.some(({ userId }) => userId === user.id)) return null;

  const task = tasks.find(({ id }) => id === taskId);
  if (taskId && !task) return null;

  return {
    projectId,
    projectName: project.name,
    isOpen: project.status === "active",
    task: task ? { id: task.id, title: task.title } : null,
    conversations: conversations(tasks, comments, unread, taskId),
    viewerId: user.id,
    members: project.members,
    messages: messageViews(messages, project.members, user.id),
    showMore: messages.length === shown && shown < MOST ? shown + PAGE : null,
  };
}
