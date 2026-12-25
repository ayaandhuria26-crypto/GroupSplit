"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useLayoutEffect, useRef } from "react";
import { ProjectShape, ProjectTitle, WhiteTab } from "./moves";
import { BackLink } from "./PageTitle";
import { PlaceholderTitle } from "./Placeholder";
import { useProjectName } from "./rememberedNames";

export type ProjectTab = "overview" | "tasks" | "chat" | "files" | "report" | "submit" | "settings";

const TABS: { tab: ProjectTab; label: string; path: string }[] = [
  { tab: "overview", label: "Overview", path: "" },
  { tab: "tasks", label: "Tasks", path: "/tasks" },
  { tab: "chat", label: "Chat", path: "/chat" },
  { tab: "files", label: "Files", path: "/files" },
  { tab: "report", label: "Report", path: "/report" },
  { tab: "submit", label: "Submit", path: "/submit" },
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
    <>
      {/* The folder from the dashboard, opened up to the size of the band. */}
      <ProjectShape id={id}>
        <span aria-hidden="true" className="absolute inset-0 bg-band" />
      </ProjectShape>
      <div className="relative pt-4 sm:pt-6">
        <div className="shows-last">
          <BackLink href="/projects" label="All projects" move="close-project" />
        </div>
        <ProjectTitle id={id}>
          <h1 className="display line-clamp-2 text-3xl break-words sm:text-4xl">
            {name ?? <PlaceholderTitle>Project name</PlaceholderTitle>}
          </h1>
        </ProjectTitle>
        <ProjectTabs id={id} current={current} />
      </div>
    </>
  );
}

// How far a project's tabs are scrolled. Every page has a bar of its own, and it
// starts where the last one stopped.
let lastScroll = { projectId: "", left: 0 };

// This much of the next tab stays in view, so people see that there are more.
const NEXT_TAB = 32;

function ProjectTabs({ id, current }: { id: string; current: ProjectTab }) {
  const bar = useRef<HTMLElement>(null);
  const currentIndex = TABS.findIndex(({ tab }) => tab === current);

  // On a phone the white tab can be out of view. This moves the bar as little as
  // it takes, before the new page shows, so the tab can slide to its place.
  useLayoutEffect(() => {
    const nav = bar.current;
    const tab = nav?.querySelector<HTMLElement>("[aria-current]");
    if (!nav || !tab) return;

    const start = lastScroll.projectId === id ? lastScroll.left : 0;
    // Far enough to show the tab's right side, but not so far that its left side is gone.
    const least = tab.offsetLeft + tab.offsetWidth + NEXT_TAB - nav.clientWidth;
    const most = tab.offsetLeft - NEXT_TAB;
    nav.scrollLeft = Math.min(Math.max(start, least), most);

    return () => {
      lastScroll = { projectId: id, left: nav.scrollLeft };
    };
  }, [id, current]);

  return (
    // When the tabs don't fit, they scroll sideways and the page stays put.
    <nav
      ref={bar}
      aria-label="Project"
      className="shows-last relative mt-6 flex gap-1 overflow-x-auto [scrollbar-width:none] print:hidden"
    >
      {TABS.map(({ tab, label, path }, index) => {
        const isOpen = index === currentIndex;
        const link = (
          <Link
            key={tab}
            href={`/projects/${id}${path}`}
            transitionTypes={[index > currentIndex ? "forward" : "back"]}
            aria-current={isOpen ? "page" : undefined}
            className={`flex min-h-12 items-center rounded-t-xl px-3 font-semibold focus-visible:-outline-offset-4 max-[360px]:px-2 sm:px-6 ${
              isOpen ? "bg-background text-foreground" : "text-band-muted hover:bg-current/10 hover:text-band-foreground"
            }`}
          >
            {label}
          </Link>
        );
        return isOpen ? <WhiteTab key={tab}>{link}</WhiteTab> : link;
      })}
    </nav>
  );
}
