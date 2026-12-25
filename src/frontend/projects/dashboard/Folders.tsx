import type { ReactNode } from "react";
import { sectionHeading } from "@/frontend/shared/styles";
import { ProjectFolder, type Folder } from "./ProjectFolder";

// The loading page uses these two as well, so nothing moves when the folders arrive.
export const twoColumns =
  "grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_1fr] lg:items-start";
export const folderGrid = "mt-5 grid grid-cols-1 gap-5 md:grid-cols-2";

// All folders, with the next tasks (children) beside them. On a phone those come
// after the projects somebody still works on, and before the ones turned in.
export function Folders({ folders, children }: { folders: Folder[]; children: ReactNode }) {
  const open = folders.filter(({ status }) => status === "active");
  const closed = folders.filter(({ status }) => status !== "active");

  return (
    <div className={twoColumns}>
      {open.length > 0 && <FolderList id="open" title="Projects" folders={open} />}
      <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">{children}</div>
      {closed.length > 0 && <FolderList id="closed" title="Turned in" folders={closed} />}
    </div>
  );
}

function FolderList({ id, title, folders }: { id: string; title: string; folders: Folder[] }) {
  return (
    <section aria-labelledby={`${id}-heading`} className="min-w-0 lg:col-start-1">
      <h2 id={`${id}-heading`} className={sectionHeading}>
        {title}
      </h2>
      <ul className={folderGrid}>
        {folders.map((folder) => (
          <li key={folder.id} className="min-w-0">
            <ProjectFolder project={folder} />
          </li>
        ))}
      </ul>
    </section>
  );
}
