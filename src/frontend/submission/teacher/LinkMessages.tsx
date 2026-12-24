import type { ReactNode } from "react";
import { AuthShell } from "@/frontend/auth/AuthShell";

// What somebody with a teacher's link reads when there is nothing to show.

function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <AuthShell>
      <h1 className="display text-4xl sm:text-5xl">{title}</h1>
      <div className="mt-4 grid grid-cols-1 gap-4 text-lg text-muted">{children}</div>
    </AuthShell>
  );
}

export function TakenBackPage({ projectName }: { projectName: string }) {
  return (
    <Message title="The group is changing something">
      <p>
        They turned in <strong className="break-words text-foreground">{projectName}</strong> and then took it back to
        change something.
      </p>
      <p>Keep this link. It works again as soon as they turn the project in the next time.</p>
    </Message>
  );
}

export function LinkNotFoundPage() {
  return (
    <Message title="This link doesn’t work">
      <p>Nothing was turned in here. A part of the link may be missing, or the group deleted its project.</p>
      <p>Ask the group to send you the link again. They find it on the Submit page of their project.</p>
    </Message>
  );
}
