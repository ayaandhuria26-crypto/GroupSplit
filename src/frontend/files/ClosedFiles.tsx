import Link from "next/link";
import type { FilesPageData } from "@/middle/files/service";
import type { ClosedStatus } from "@/middle/projects/closed";
import { textLink } from "@/frontend/shared/styles";
import { TogetherSection } from "@/frontend/together/TogetherSection";
import { UploadSection } from "@/frontend/uploads/UploadSection";
import { FileRow } from "./FileRow";

// The files of a project that is turned in or archived: only what was linked, and
// nothing to press, because nobody can link or unlink a file any more.
export function ClosedFiles({ data, status }: { data: FilesPageData; status: ClosedStatus }) {
  const { files, projectId, connectHref } = data;
  const isTurnedIn = status === "submitted";

  return (
    <div className="grid max-w-3xl grid-cols-1 gap-12">
      <section aria-labelledby="files-heading">
        <h2 id="files-heading" className="display text-3xl sm:text-4xl">
          {files.length === 0 ? "No files were linked" : `${files.length} linked ${files.length === 1 ? "file" : "files"}`}
        </h2>
        <p className="mt-2 text-lg text-muted">
          This project is {isTurnedIn ? "turned in" : "archived"}, so nobody can link or unlink a file.
          {files.length > 0 && " These aren’t checked anymore, and what you write in them now doesn’t count."}
        </p>
        {isTurnedIn && (
          <Link
            href={`/projects/${projectId}/submit`}
            transitionTypes={["forward"]}
            className={`${textLink} inline-flex min-h-11 items-center`}
          >
            See what you turned in
          </Link>
        )}
        <ul className="mt-3 divide-y divide-border">
          {files.map((file) => (
            <FileRow key={file.id} file={file} projectId={projectId} connectHref={connectHref} />
          ))}
        </ul>
      </section>
      <TogetherSection {...data} isOpen={false} />
      <UploadSection {...data} isOpen={false} />
    </div>
  );
}
