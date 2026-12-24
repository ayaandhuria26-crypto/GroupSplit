import { dangerButton, menuItem } from "@/frontend/shared/styles";
import { SubmitButton } from "@/frontend/shared/SubmitButton";
import { TaskActionForm } from "./BoardActions";

// Opens to ask first. <details> works even before the page's scripts load.
export function DeleteTaskButton({ projectId, taskId, title }: { projectId: string; taskId: string; title: string }) {
  return (
    <details>
      <summary className={`${menuItem} list-none text-bad [&::-webkit-details-marker]:hidden`}>
        Delete<span className="sr-only"> {title}</span>
      </summary>
      <TaskActionForm run="delete" projectId={projectId} taskId={taskId} className="px-3 pt-1 pb-3 text-sm">
        <p className="text-muted">This can&rsquo;t be undone.</p>
        <SubmitButton pendingText="Deleting…" label={`Yes, delete ${title}`} className={`${dangerButton} mt-2 w-full`}>
          Yes, delete it
        </SubmitButton>
      </TaskActionForm>
    </details>
  );
}
