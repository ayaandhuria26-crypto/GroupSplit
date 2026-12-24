const EVERY_MS = 3000;
const TIMES = 20;

// Calls `refresh` every few seconds for about a minute, then stops by itself.
// Skips its turn while the tab is hidden. Returns a function that stops it early.
export function repeatForAWhile(refresh: () => void, isHidden: () => boolean): () => void {
  let left = TIMES;
  const timer = setInterval(() => {
    if (isHidden()) return;
    refresh();
    left--;
    if (left === 0) clearInterval(timer);
  }, EVERY_MS);
  return () => clearInterval(timer);
}
