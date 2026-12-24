import { describe, expect, it } from "vitest";
import { aFewAtATime } from "./aFewAtATime";

// Takes this many turns before it's finished.
async function turns(count: number) {
  for (let turn = 0; turn < count; turn++) await Promise.resolve();
}

describe("aFewAtATime", () => {
  it("keeps the order, whichever is finished first", async () => {
    const answers = await aFewAtATime([30, 1, 10], 3, async (length) => {
      await turns(length);
      return `took ${length}`;
    });
    expect(answers).toEqual(["took 30", "took 1", "took 10"]);
  });

  it("never does more at once than allowed", async () => {
    let running = 0;
    let most = 0;
    await aFewAtATime(Array.from({ length: 10 }), 3, async () => {
      most = Math.max(most, ++running);
      await turns(5);
      running--;
    });
    expect(most).toBe(3);
  });

  it("has nothing to do without items", async () => {
    expect(await aFewAtATime([], 3, async () => "never")).toEqual([]);
  });

  it("waits for what is running after an error, and starts nothing new", async () => {
    const finished: string[] = [];
    const work = aFewAtATime(["slow", "breaks", "never starts"], 2, async (item) => {
      await turns(item === "slow" ? 50 : 1);
      if (item === "breaks") throw new Error("broken");
      finished.push(item);
    });
    await expect(work).rejects.toThrow("broken");
    expect(finished).toEqual(["slow"]);
  });
});
