import Link from "next/link";
import type { ReactNode } from "react";

// One line of a list where the whole line is the link.
export function LinkRow({
  href,
  start,
  title,
  detail,
  end,
}: {
  href: string;
  start?: ReactNode;
  title: ReactNode;
  detail: ReactNode;
  end?: ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        // A link to a place on this same page has nowhere to go forward to.
        transitionTypes={href.startsWith("#") ? undefined : ["forward"]}
        className="group flex min-h-16 items-center gap-4 rounded-md py-3"
      >
        {start}
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 font-semibold break-words group-hover:underline">{title}</span>
          <span className="line-clamp-3 text-sm break-words">{detail}</span>
        </span>
        {end}
      </Link>
    </li>
  );
}
