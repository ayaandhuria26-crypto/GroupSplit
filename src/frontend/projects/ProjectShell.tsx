import type { ReactNode } from "react";
import { AppShell } from "@/frontend/shared/AppShell";
import { ProjectBand, type ProjectTab } from "@/frontend/shared/ProjectBand";

export type { ProjectTab };

export function ProjectShell({
  id,
  name,
  current,
  narrow,
  children,
}: {
  id: string;
  name: string;
  current: ProjectTab;
  narrow?: boolean;
  children: ReactNode;
}) {
  return (
    <AppShell narrow={narrow} band={<ProjectBand current={current} project={{ id, name }} />}>
      {children}
    </AppShell>
  );
}
