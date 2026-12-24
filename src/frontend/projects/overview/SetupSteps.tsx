import { ArrowRightIcon, CheckIcon } from "@/frontend/shared/icons";
import { sectionHeading } from "@/frontend/shared/styles";
import { LinkRow } from "./LinkRow";

// What a new group does first.
export function SetupSteps({
  base,
  memberCount,
  taskCount,
  fileCount,
}: {
  base: string;
  memberCount: number;
  taskCount: number;
  fileCount: number;
}) {
  const steps = [
    {
      done: memberCount > 1,
      title: "Invite your group",
      detail: memberCount > 1 ? `${memberCount} people are in` : "It’s only you so far. Send them the link.",
      href: "#invite",
    },
    {
      done: taskCount > 0,
      title: "Split the work into tasks",
      detail: taskCount > 0 ? "Tasks are added" : "Add tasks, sizes and who does what.",
      href: `${base}/tasks`,
    },
    {
      done: fileCount > 0,
      title: "Link your Google Docs or Slides",
      detail: fileCount > 0 ? "Files are linked" : "Writing counts from the moment a file is linked.",
      href: `${base}/files`,
    },
  ];

  return (
    <section aria-labelledby="setup-heading" className="rounded-xl bg-highlight p-5 sm:p-6">
      <h2 id="setup-heading" className={sectionHeading}>
        Get set up
      </h2>
      <ol className="mt-3 divide-y divide-foreground/15">
        {steps.map((step) => (
          <LinkRow
            key={step.title}
            href={step.href}
            start={
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-foreground ${
                  step.done ? "bg-foreground text-background" : ""
                }`}
              >
                {step.done && <CheckIcon className="h-4 w-4" />}
              </span>
            }
            title={
              <>
                {step.title}
                {step.done && <span className="sr-only"> (done)</span>}
              </>
            }
            detail={step.detail}
            end={!step.done && <ArrowRightIcon />}
          />
        ))}
      </ol>
    </section>
  );
}
