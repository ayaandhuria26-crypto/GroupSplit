export type AgreementSummary = {
  agreedCount: number;
  total: number;
  everyone: boolean;
  missing: string[];
  viewerAgreed: boolean;
};

// Only current joined members count: someone who left no longer blocks
// agreement, and their old agreement no longer counts toward it.
export function summarizeAgreement(
  agreedBy: readonly string[],
  members: readonly { userId: string; name: string }[],
  viewerId: string,
): AgreementSummary {
  const agreed = new Set(agreedBy);
  const missing = members.filter((member) => !agreed.has(member.userId)).map((member) => member.name);
  const agreedCount = members.length - missing.length;

  return {
    agreedCount,
    total: members.length,
    everyone: members.length > 0 && missing.length === 0,
    missing,
    viewerAgreed: agreed.has(viewerId),
  };
}

// SPEC section 6: S=1, M=2, L=3 points.
export const SIZE_POINTS = { S: 1, M: 2, L: 3 } as const;

export function sumPoints(tasks: readonly { size: keyof typeof SIZE_POINTS }[]): number {
  return tasks.reduce((sum, task) => sum + SIZE_POINTS[task.size], 0);
}
