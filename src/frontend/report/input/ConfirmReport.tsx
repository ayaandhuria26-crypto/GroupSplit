import { seenPercents, type GroupAnswer } from "@/middle/report/input/confirmations";
import type { ReportInput } from "@/middle/report/input/load";
import { Avatar } from "@/frontend/shared/Avatar";
import { CheckIcon } from "@/frontend/shared/icons";
import { personClass } from "@/frontend/shared/people";
import { sectionHeading } from "@/frontend/shared/styles";
import { ConfirmForm } from "./ConfirmForm";

// Who says the report looks right, and the button to say so yourself.
export function ConfirmReport({
  input: { projectId, isOpen, percents, answers },
  hasText = false,
}: {
  input: ReportInput;
  // Whether the page has marked text to look at.
  hasText?: boolean;
}) {
  // Without numbers there is nothing to say yes to.
  if (!percents) return null;
  const own = isOpen ? answers.find((answer) => answer.isViewer) : undefined;

  return (
    <section aria-labelledby="confirm-heading">
      <h2 id="confirm-heading" className={sectionHeading}>
        {isOpen && <span className="print:hidden">Does this look right?</span>}
        <span className={isOpen ? "hidden print:inline" : undefined}>What the group said</span>
      </h2>
      {own && <ConfirmForm projectId={projectId} seen={seenPercents(percents)} confirmed={own.confirmed} hasText={hasText} />}
      <ul className="mt-6 grid grid-cols-1 gap-3">
        {answers.map((answer) => (
          <li key={answer.userId} className="flex items-center gap-3">
            <Avatar name={answer.name} color={personClass(answer.index)} />
            <p className="min-w-0">
              <span className="block truncate font-semibold">
                {answer.name}
                {answer.isViewer && <span className="font-normal text-muted"> (you)</span>}
              </span>
              <span className={`flex items-center gap-1 text-sm ${answer.confirmed === "yes" ? "font-medium text-good" : "text-muted"}`}>
                {answer.confirmed === "yes" && <CheckIcon className="h-4 w-4" />}
                {answerText(answer, isOpen)}
              </span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function answerText({ confirmed, commented }: GroupAnswer, isOpen: boolean): string {
  if (confirmed === "yes") return commented ? "Says it looks right, and wrote a comment" : "Says it looks right";
  if (confirmed === "changed") return `Said yes before the numbers changed${commented ? ", and wrote a comment" : ""}`;
  if (commented) return "Wrote a comment";
  return isOpen ? "No answer yet" : "No answer";
}
