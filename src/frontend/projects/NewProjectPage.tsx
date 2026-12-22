import { AppShell } from "@/frontend/shared/AppShell";
import { NewProjectForm } from "./NewProjectForm";

export function NewProjectPage() {
  return (
    <AppShell>
      <h1 className="text-3xl font-bold tracking-tight">New project</h1>
      <p className="mt-2 text-muted">You can add tasks and invite your group right after this.</p>
      <NewProjectForm />
    </AppShell>
  );
}
