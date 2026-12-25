import Link from "next/link";
import type { ChatPageData } from "@/middle/chat/service";
import { boardHref } from "@/middle/tasks/board";
import { ProjectShell } from "@/frontend/projects/ProjectShell";
import { textLink } from "@/frontend/shared/styles";
import { ChatRoom } from "./ChatRoom";
import { Conversations } from "./Conversations";
import "./chat.css";

export function ChatPage({ chat }: { chat: ChatPageData }) {
  const { projectId, projectName, task } = chat;

  return (
    <ProjectShell id={projectId} name={projectName} current="chat">
      <div className="chat flex flex-1 flex-col gap-3 lg:flex-row lg:gap-12">
        <Conversations projectId={projectId} conversations={chat.conversations} currentTaskId={task?.id ?? null} />

        <section aria-labelledby="chat-heading" className="flex min-w-0 flex-1 flex-col">
          {task ? (
            <div className="flex flex-wrap items-center justify-between gap-x-6">
              <h2 id="chat-heading" className="display min-w-0 text-xl break-words sm:text-3xl">
                {task.title}
              </h2>
              <Link
                href={boardHref(projectId, "everyone", task.id)}
                transitionTypes={["back"]}
                className={`${textLink} inline-flex min-h-11 items-center`}
              >
                See the task
              </Link>
            </div>
          ) : (
            // On a phone, the tab and the list above say the same already.
            <h2 id="chat-heading" className="display text-3xl max-sm:sr-only">
              Whole group
            </h2>
          )}
          <ChatRoom chat={chat} />
        </section>
      </div>
    </ProjectShell>
  );
}
