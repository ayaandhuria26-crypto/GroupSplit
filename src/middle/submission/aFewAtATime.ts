// Does the same work for every item, a few at a time, and gives the answers in the
// order of the items.
//
// After an error it starts nothing new, but it waits for what is still running.
// So when it throws, all is quiet, and whoever cleans up finds everything.
export async function aFewAtATime<Item, Answer>(
  items: readonly Item[],
  limit: number,
  work: (item: Item) => Promise<Answer>,
): Promise<Answer[]> {
  const answers: Answer[] = [];
  const waiting = [...items.entries()];

  // Each worker takes the next item from the line until the line is empty.
  async function worker() {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      const [place, item] = next;
      try {
        answers[place] = await work(item);
      } catch (error) {
        waiting.length = 0;
        throw error;
      }
    }
  }

  const workers = await Promise.allSettled(Array.from({ length: limit }, worker));
  const failed = workers.find((result) => result.status === "rejected");
  if (failed) throw failed.reason;
  return answers;
}
