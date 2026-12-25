import Link from "next/link";
import { isVisitingDemo } from "@/middle/demo/visitor";
import { textLink } from "@/frontend/shared/styles";

// The demo opens on the report. This says what it is, and what is worth a look.
export async function DemoGuide({ projectId, isOpen }: { projectId: string; isOpen: boolean }) {
  if (!(await isVisitingDemo())) return null;

  const project = `/projects/${projectId}`;
  const stops = [
    {
      href: "#marked-text",
      title: "Who wrote which words",
      text: "Pick a name, and only that person’s words stay marked.",
    },
    {
      href: `${project}/tasks`,
      title: "The task board",
      text: isOpen
        ? "Press Auto-split, or add a task and watch the AI pick its size."
        : "It’s closed now. To try Auto-split, take the project back first.",
    },
    {
      href: `${project}/submit`,
      title: "What the teacher gets",
      text: isOpen ? "Turn the project in, then open the teacher’s link." : "It’s turned in, so the teacher’s link works.",
    },
  ];

  return (
    <aside aria-label="About this demo" className="mb-8 rounded-xl bg-highlight p-5 print:hidden">
      <p>You&rsquo;re Robin, and everything in this project is made up. Three things to try:</p>
      <ol className="mt-2 grid gap-x-10 sm:grid-cols-3">
        {stops.map(({ href, title, text }, index) => (
          <li key={href}>
            {index + 1}.{" "}
            <Link href={href} className={`${textLink} inline-flex min-h-11 items-center`}>
              {title}
            </Link>
            {/* On a phone, the report itself has to be on the first screen. */}
            <p className="hidden text-sm sm:block">{text}</p>
          </li>
        ))}
      </ol>
    </aside>
  );
}
