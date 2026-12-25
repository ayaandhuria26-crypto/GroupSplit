import type { CSSProperties } from "react";

// Where every part of a bar starts and how much of it it gets, for "split-part" in
// motion.css. There is a small gap between two parts, but none for an empty one.
export function splitBar(amounts: number[]): CSSProperties[] {
  const total = amounts.reduce((sum, amount) => sum + amount, 0);
  const gaps = amounts.filter((amount) => amount > 0).length - 1;
  let before = 0;
  let gapsBefore = 0;

  return amounts.map((amount) => {
    const part = { "--start": before / total, "--share": amount / total, "--gaps": gaps, "--gaps-before": gapsBefore };
    before += amount;
    if (amount > 0) gapsBefore += 1;
    return part as CSSProperties;
  });
}
