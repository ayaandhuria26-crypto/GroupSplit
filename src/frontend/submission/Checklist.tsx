import Link from "next/link";
import type { ChecklistItem } from "@/middle/submission/checklist";
import { textLink } from "@/frontend/shared/styles";

export function Checklist({ items }: { items: ChecklistItem[] }) {
  return (
    <section aria-labelledby="checklist-heading">
      <h3 id="checklist-heading" className="sr-only">
        Before you turn in
      </h3>
      <p className="max-w-xl text-lg text-muted">
        {items.every((item) => item.isDone)
          ? "Everything on the list is done."
          : "Finish what’s still open, or turn in anyway. Your teacher will see what was open."}
      </p>
      <ul className="mt-3 divide-y divide-border">
        {items.map((item) => (
          <li key={item.key} className="flex items-start gap-4 py-5">
            <Mark isDone={item.isDone} />
            <div className="min-w-0 flex-1">
              <h4 className="text-lg leading-snug font-bold">
                <span className="sr-only">{item.isDone ? "Done: " : "Still open: "}</span>
                {item.title}
              </h4>
              <p className="mt-1 max-w-xl break-words">{item.text}</p>
              {item.todo && (
                <Link href={item.href} className={`${textLink} inline-flex min-h-11 items-center`}>
                  {item.todo}
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

// An empty circle, or a full one. Its tick is drawn when the page opens.
function Mark({ isDone }: { isDone: boolean }) {
  if (!isDone) return <span className="h-7 w-7 shrink-0 rounded-full border-3 border-input" />;
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-good text-background">
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
      >
        <path
          d="m5 12.5 4.5 4.5L19 7.5"
          pathLength="1"
          className="[stroke-dasharray:1] motion-safe:transition-[stroke-dashoffset] motion-safe:delay-150 motion-safe:duration-300 motion-safe:starting:[stroke-dashoffset:1]"
        />
      </svg>
    </span>
  );
}
