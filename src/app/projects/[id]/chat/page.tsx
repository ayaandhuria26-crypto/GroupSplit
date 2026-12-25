import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChatPage } from "@/frontend/chat/ChatPage";
import { loadChatPage, parseShown } from "@/middle/chat/service";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ task?: string | string[]; show?: string | string[] }>;
};

export const metadata: Metadata = { title: "Chat · GroupSplit" };

export default async function Page({ params, searchParams }: Props) {
  const [{ id }, { task, show }] = await Promise.all([params, searchParams]);
  const chat = await loadChatPage(id, typeof task === "string" ? task : null, parseShown(show));
  if (!chat) notFound();

  // The key starts a new box for every conversation, so half a message to the
  // whole group can't end up under a task.
  return <ChatPage key={chat.task?.id} chat={chat} />;
}
