import type { ReportInput } from "@/middle/report/input/load";
import { ConfirmReport } from "@/frontend/report/input/ConfirmReport";
import { ReportComments } from "@/frontend/report/input/ReportComments";

// What the group says about the shares above it.
export function GroupAnswers({ input }: { input: ReportInput }) {
  // Without numbers there was nothing to say yes to, only to comment on.
  if (!input.percents) return <ReportComments input={input} />;

  return (
    <div className="grid grid-cols-1 gap-x-12 gap-y-10 lg:grid-cols-[22rem_minmax(0,1fr)] print:block print:[&>*+*]:mt-10">
      <ConfirmReport input={input} />
      <ReportComments input={input} />
    </div>
  );
}
