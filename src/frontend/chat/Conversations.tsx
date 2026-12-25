import Link from "next/link";
import { chatHref } from "@/middle/chat/address";
import type { Conversation } from "@/middle/chat/view";
import { WhileOpening } from "./WhileOpening";

// On a phone it's a row that scrolls sideways, up to the edges of the screen, so
// people see that there are more. On a bigger screen it's a list next to the chat.
export function Conversations({
  projectId,
  conversations,
  currentTaskId,
}: {
  projectId: string;
  conversations: Conversation[];
  currentTaskId: string | null;
}) {
  return (
    // With only one, a phone has nothing to choose from.
    <nav
      aria-label="Conversations"
      className={`relative min-w-0 lg:w-64 lg:shrink-0 ${conversations.length === 1 ? "max-lg:hidden" : ""}`}
    >
      {/* A long list scrolls by itself, or it would push the chat off the screen. */}
      <div className="lg:absolute lg:-inset-x-1 lg:inset-y-0 lg:overflow-y-auto lg:px-1">
        {/* relative: or the hidden words in here would make the whole page wider. */}
        <ul className="relative -mx-4 flex gap-1 scroll-px-4 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:-mx-8 sm:px-8 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
          {conversations.map(({ taskId, title, unread }) => {
            const isOpen = taskId === currentTaskId;
            return (
              <li key={taskId ?? "group"} className={`shrink-0 ${isOpen ? "[scroll-initial-target:nearest]" : ""}`}>
                <Link
                  href={chatHref(projectId, taskId)}
                  aria-current={isOpen ? "page" : undefined}
                  className={`relative flex min-h-11 max-w-60 items-center gap-2 rounded-lg px-3 py-2 lg:max-w-none ${
                    isOpen ? "bg-surface font-bold" : "font-medium hover:bg-surface"
                  }`}
                >
                  <WhileOpening />
                  <span className="relative truncate">{title}</span>
                  {unread > 0 && !isOpen && (
                    <span className="relative shrink-0 rounded-full bg-brand px-2 text-sm font-bold text-ink">
                      {unread}
                      <span className="sr-only"> new</span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
        {conversations.length === 1 && (
          <p className="mt-2 px-3 text-sm text-muted">
            Comments on a task get their own place here. Choose &ldquo;Comment&rdquo; on a task to start.
          </p>
        )}
      </div>
    </nav>
  );
}
