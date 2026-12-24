import type { ReactNode } from "react";
import { ChevronDownIcon } from "@/frontend/shared/icons";
import { SECTION_LIST_ID } from "./SectionNav";

// One part of a reading page, with a way back to the list on phones, where the
// list doesn't stay on the screen.
export function InfoSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="info-section mb-16 scroll-mt-8 border-t-4 border-foreground pt-6 text-[1.0625rem] leading-7 text-pretty"
    >
      <h2 id={`${id}-heading`} className="display text-3xl sm:text-4xl">
        <span>{title}</span>
      </h2>
      {children}
      <a
        href={`#${SECTION_LIST_ID}`}
        className="mt-6 inline-flex min-h-11 items-center gap-1 rounded-md text-sm font-semibold text-muted hover:text-foreground lg:hidden"
      >
        <ChevronDownIcon className="h-4 w-4 rotate-180" />
        Back to the list
      </a>
    </section>
  );
}
