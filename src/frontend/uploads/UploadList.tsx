import type { ReactNode } from "react";
import type { UploadView } from "@/middle/uploads/view";
import { Avatar } from "@/frontend/shared/Avatar";
import { formatDay } from "@/frontend/shared/formatDate";
import { personClass } from "@/frontend/shared/people";

// under is what comes below one upload, like its delete button.
export function UploadList({ uploads, under }: { uploads: UploadView[]; under?: (upload: UploadView) => ReactNode }) {
  return (
    <ul className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2">
      {uploads.map((upload) => (
        <li key={upload.id} className="min-w-0">
          <a href={upload.href} target={upload.isPicture ? "_blank" : undefined} rel="noopener" className="group block rounded-lg">
            {upload.isPicture ? (
              // The address is different every time, so Next can't make a smaller copy of it.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={upload.href} alt="" loading="lazy" className="aspect-4/3 w-full rounded-lg bg-surface object-cover" />
            ) : (
              <span className="flex aspect-4/3 w-full items-center justify-center rounded-lg bg-surface font-semibold">Download</span>
            )}
            <span className="mt-3 block font-semibold break-words group-hover:underline">
              {upload.title}
              {upload.isPicture && <span className="sr-only"> (opens in a new tab)</span>}
            </span>
          </a>
          <p className="mt-0.5 break-words whitespace-pre-line">{upload.about}</p>
          <p className="mt-2 flex items-center gap-2 text-sm text-muted">
            <Avatar name={upload.name} color={personClass(upload.index)} size="sm" />
            <span className="min-w-0 truncate">
              {upload.isViewer ? "You" : upload.name}, {formatDay(new Date(upload.createdAt))}
            </span>
          </p>
          {under?.(upload)}
        </li>
      ))}
    </ul>
  );
}
