"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { BackLink } from "./PageTitle";
import { PlaceholderTitle } from "./Placeholder";
import { useProjectName } from "./rememberedNames";

export type ProjectTab = "overview" | "tasks" | "files" | "settings";

const TABS: { tab: ProjectTab; label: string; path: string }[] = [
  { tab: "overview", label: "Overview", path: "" },
  { tab: "tasks", label: "Tasks", path: "/tasks" },
  { tab: "files", label: "Files", path: "/files" },
  { tab: "settings", label: "Settings", path: "/settings" },
];

// A project looks like a folder: its name on the front, one tab per page.
// Loading pages leave out the project. Its id is in the address, so their tabs
// already work.
export function ProjectBand({ current, project }: { current: ProjectTab; project?: { id: string; name: string } }) {
  const params = useParams<{ id: string }>();
  const id = project?.id ?? params.id;
  const name = useProjectName(id, project?.name);

  return (
    <div className="pt-4 sm:pt-6">
      <BackLink href="/projects" label="All projects" />
      <h1 className="display line-clamp-2 text-3xl break-words sm:text-4xl">
        {name ?? <PlaceholderTitle>Project name</PlaceholderTitle>}
      </h1>
      {/* When the tabs don't fit, they scroll sideways and the page stays put. */}
      <nav aria-label="Project" className="mt-6 flex gap-1 overflow-x-auto [scrollbar-width:none]">
        {TABS.map(({ tab, label, path }) => (
          <Link
            key={tab}
            href={`/projects/${id}${path}`}
            aria-current={tab === current ? "page" : undefined}
            className={`flex min-h-12 items-center rounded-t-xl px-3 font-semibold focus-visible:-outline-offset-4 max-[360px]:px-2 sm:px-6 ${
              tab === current ? "bg-background text-foreground" : "text-band-muted hover:bg-current/10 hover:text-band-foreground"
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
