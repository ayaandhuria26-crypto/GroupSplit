import type { AppliedDeduction } from "@/backend/classes/deductions";
import type { ReportView } from "@/middle/report/types";

export type DeductionView = {
  userId: string;
  name: string;
  index: number;
  // Percent off the grade.
  percent: number;
  // Null while it is only a suggestion.
  appliedAt: string | null;
};

// Everyone the report suggests a deduction for, and what the teacher did with it.
export function deductionViews(report: ReportView, applied: readonly AppliedDeduction[]): DeductionView[] {
  return report.details.flatMap(({ id, name, index, deduction }) => {
    if (deduction === null || deduction === 0) return [];
    const used = applied.find(({ userId }) => userId === id);
    return [{ userId: id, name, index, percent: deduction, appliedAt: used?.appliedAt ?? null }];
  });
}
