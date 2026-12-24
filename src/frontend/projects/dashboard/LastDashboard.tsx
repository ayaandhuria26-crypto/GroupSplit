"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { PlaceholderBlock, PlaceholderText, PlaceholderTitle } from "@/frontend/shared/Placeholder";
import { sectionHeading } from "@/frontend/shared/styles";
import { DashboardActions } from "./DashboardActions";
import { ProjectFolder, type Folder } from "./ProjectFolder";

// What the dashboard showed the last time in this tab. The loading page shows it
// again without the numbers, so "All projects" leads back to folders that are
// already in their places. It is never saved on the computer.
type Shown = { title: string; lead: string; folders: Folder[] };
let last: (Shown & { bannersHeight: number }) | null = null;

// Holds the banners at the top of the dashboard, because their height decides
// where the folders are.
export function RememberDashboard({ title, lead, folders, children }: Shown & { children: ReactNode }) {
  const banners = useRef<HTMLDivElement>(null);

  // Effects only run in the browser, so the server never keeps anyone's folders.
  useEffect(() => {
    last = { title, lead, folders, bannersHeight: banners.current?.offsetHeight ?? 0 };
  }, [title, lead, folders]);

  return (
    <div ref={banners} className="grid gap-3 not-empty:mb-10">
      {children}
    </div>
  );
}

export function LastTitle() {
  return last?.title ?? <PlaceholderTitle>Hi, somebody</PlaceholderTitle>;
}

export function LastLead() {
  return <PlaceholderText>{last?.lead ?? "You have 3 open tasks."}</PlaceholderText>;
}

export function LastActions() {
  if (last?.folders.length) return <DashboardActions />;

  const button = "h-12 rounded-lg bg-current/10 motion-safe:animate-pulse";
  return (
    <>
      <span aria-hidden="true" className={`${button} sm:w-40`} />
      <span aria-hidden="true" className={`${button} sm:w-44`} />
    </>
  );
}

export function LastFolders() {
  const folders = last?.folders ?? [];
  const bannersHeight = last?.bannersHeight ?? 0;

  return (
    <>
      {bannersHeight > 0 && (
        <div style={{ height: bannersHeight }} className="mb-10 grid">
          <PlaceholderBlock className="h-full" />
        </div>
      )}
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div>
          {folders.length > 0 ? (
            <h2 className={sectionHeading}>Projects</h2>
          ) : (
            <p className={sectionHeading}>
              <PlaceholderText>Projects</PlaceholderText>
            </p>
          )}
          <ul className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
            {folders.length > 0
              ? folders.map((folder) => (
                  <li key={folder.id}>
                    <ProjectFolder project={{ ...folder, counts: undefined }} />
                  </li>
                ))
              : [1, 2].map((number) => <FolderPlaceholder key={number} />)}
          </ul>
        </div>
        <PlaceholderBlock className="h-72" />
      </div>
    </>
  );
}

function FolderPlaceholder() {
  return (
    <li aria-hidden="true" className="motion-safe:animate-pulse">
      <div className="h-9 w-28 rounded-t-xl bg-surface" />
      <div className="h-52 rounded-xl rounded-tl-none bg-surface" />
    </li>
  );
}
