// Whole percents that add up to 100. What gets lost by rounding down goes to
// whoever lost the most. Equal parts always get equal numbers, so three of them
// are 33, 33 and 33.
export function wholePercents(amounts: readonly number[]): number[] {
  const total = amounts.reduce((sum, amount) => sum + amount, 0);
  if (total === 0) return amounts.map(() => 0);

  // In millionths of a percent, because computers are only exact with whole numbers.
  const parts = amounts.map((amount) => Math.round((amount / total) * 100 * MILLION));
  const lost = (part: number) => part % MILLION;
  const times = (part: number) => parts.filter((other) => other === part).length;

  let missing = 100 - parts.reduce((sum, part) => sum + Math.floor(part / MILLION), 0);
  const roundedUp = new Set<number>();
  for (const part of [...new Set(parts)].sort((a, b) => lost(b) - lost(a) || times(b) - times(a))) {
    if (lost(part) === 0 || times(part) > missing) continue;
    roundedUp.add(part);
    missing -= times(part);
  }
  return parts.map((part) => Math.floor(part / MILLION) + (roundedUp.has(part) ? 1 : 0));
}

const MILLION = 1_000_000;

// Cuts a whole number into whole parts, each as big as its amount says. What is
// rounded is the sum so far and not each part, so the parts always add up again.
export function partsOf(whole: number, amounts: readonly number[]): number[] {
  const total = amounts.reduce((sum, amount) => sum + amount, 0);
  if (total === 0) return amounts.map(() => 0);

  let sum = 0;
  return amounts.map((amount) => {
    const before = Math.round((sum / total) * whole);
    sum += amount;
    return Math.round((sum / total) * whole) - before;
  });
}
