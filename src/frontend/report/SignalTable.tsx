import type { SignalName, SignalView } from "@/middle/report/types";
import { rangeText } from "./sentences";

export const EXPLANATIONS: Record<SignalName, string> = {
  content: "Words that are in the linked files now. An edited word counts half.",
  tasks: "Finished tasks that everyone agreed to. Bigger ones count more, late ones half.",
  peer: "How the teammates split their 100 points.",
  activity: "On how many days someone worked in a linked file.",
  communication: "Check-ins, answers to reminders, and comments on tasks.",
};

// Null for somebody on their own, who has nobody to compare with.
export type Fair = { share: number; range: [low: number, high: number] } | null;

// How one share came about: up to five lines that add up to it. Every bar is as
// wide as the work of the whole group.
export function SignalTable({ signals, share, fair, isOwn }: { signals: SignalView[]; share: number; fair: Fair; isOwn: boolean }) {
  const heading = "pb-2 pl-3 text-right font-normal whitespace-nowrap";

  return (
    <table className="w-full border-collapse text-left tabular-nums">
      <thead>
        <tr className="text-sm text-muted">
          <th scope="col">
            <span className="sr-only">What counts</span>
          </th>
          <th scope="col" className={heading}>
            {isOwn ? "Your part" : "Part"}
          </th>
          <th scope="col" className={heading}>
            Counts
          </th>
          <th scope="col" className={heading}>
            Adds
          </th>
        </tr>
      </thead>
      {signals.map((signal) => (
        <SignalRows key={signal.name} signal={signal} fair={fair} isOwn={isOwn} />
      ))}
      <tbody className="break-inside-avoid border-t-2 border-foreground">
        <tr>
          <th scope="row" colSpan={3} className="pt-3 text-lg font-bold">
            {isOwn ? "Your share" : "Share"}
          </th>
          <td className="display pt-3 pl-3 text-right text-2xl">{share}%</td>
        </tr>
        <tr>
          <td colSpan={4}>
            <Bar percent={share} lines={fair ? fair.range : []} />
            {fair && (
              <p style={{ marginLeft: `${fair.range[0]}%` }} className="mt-1.5 text-sm text-muted">
                Fair: {rangeText(fair.range)}
              </p>
            )}
          </td>
        </tr>
      </tbody>
    </table>
  );
}

function SignalRows({ signal, fair, isOwn }: { signal: SignalView; fair: Fair; isOwn: boolean }) {
  const { name, label, weight, percent, note, counts, adds } = signal;
  const isCounted = percent !== null;
  const explanation = isCounted ? EXPLANATIONS[name] : `${note} It would count ${weight}%.`;

  return (
    <tbody className="break-inside-avoid border-t border-border">
      <tr>
        <th scope="row" className="pt-3 font-semibold print:pt-2">
          {label}
        </th>
        {isCounted ? (
          <>
            <td className="pt-3 pl-3 text-right print:pt-2">{percent}%</td>
            <td className="pt-3 pl-3 text-right text-muted print:pt-2">{counts}%</td>
            <td className="w-16 pt-3 pl-3 text-right font-bold print:pt-2">{adds}</td>
          </>
        ) : (
          <td colSpan={3} className="pt-3 pl-3 text-right text-muted print:pt-2">
            Not counted
          </td>
        )}
      </tr>
      <tr>
        <td colSpan={4} className="pb-3 print:pb-2">
          {isCounted && <Bar percent={percent} lines={fair ? [fair.share] : []} />}
          {/* The teacher has these once for everybody. */}
          {isOwn && <p className="mt-1.5 text-sm text-muted">{explanation}</p>}
        </td>
      </tr>
    </tbody>
  );
}

function Bar({ percent, lines }: { percent: number; lines: number[] }) {
  return (
    <div aria-hidden="true" className="relative mt-2 h-3 rounded-sm bg-surface">
      <div style={{ width: `${percent}%` }} className="h-full rounded-sm bg-(--person)" />
      {lines.map((line) => (
        <div key={line} style={{ left: `${line}%` }} className="absolute -inset-y-1 w-0.5 bg-foreground" />
      ))}
    </div>
  );
}
