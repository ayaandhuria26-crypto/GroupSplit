import { AppShell, PageTitle } from "@/frontend/shared/AppShell";
import { NewProjectForm } from "./NewProjectForm";

export function NewProjectPage() {
  return (
    <AppShell
      narrow
      band={
        <PageTitle
          title="New project"
          lead="You can invite your group and add tasks right after this."
          back={{ href: "/projects", label: "All projects" }}
        />
      }
    >
      <NewProjectForm />
    </AppShell>
  );
}
