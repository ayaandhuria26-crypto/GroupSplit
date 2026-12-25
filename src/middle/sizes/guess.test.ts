import { describe, expect, it } from "vitest";
import type { TaskSize } from "@/backend/tasks/queries";
import { EXAMPLES } from "./examples";
import { guessSize, learnSizes, secondOpinion } from "./guess";
import { UNSEEN } from "./unseen";

type Marks = { said: number; right: number; farOff: number };

// How often the model says something, and how often that is right. "Far off" is
// small instead of large, or the other way round.
function mark(tasks: [TaskSize, string, string | undefined][]): Marks {
  const marks = { said: 0, right: 0, farOff: 0 };
  for (const [size, , guess] of tasks) {
    if (!guess) continue;
    marks.said += 1;
    if (guess === size) marks.right += 1;
    else if (guess !== "M" && size !== "M") marks.farOff += 1;
  }
  return marks;
}

const listed = (tasks: Record<TaskSize, string[]>) =>
  Object.entries(tasks).flatMap(([size, titles]) => titles.map((title) => [size as TaskSize, title] as const));

describe("guessSize", () => {
  it("tells the size, and the words that made it think so", () => {
    expect(guessSize("Make the title slide")).toEqual({ size: "S", because: ["title"] });
    expect(guessSize("Write the introduction")).toEqual({ size: "M", because: ["introduction"] });
    expect(guessSize("Make a poster")).toEqual({ size: "L", because: ["make", "poster"] });
    expect(guessSize("Write the whole essay about whales")).toEqual({ size: "L", because: ["whole", "essay"] });
  });

  it("says nothing when it doesn't know, or isn't sure", () => {
    expect(guessSize("")).toBeNull();
    expect(guessSize("asdf qwerty")).toBeNull();
    expect(guessSize("Write")).toBeNull();
  });

  it("knows a word in every form, and a number as a digit", () => {
    expect(guessSize("PRINTING the posters!")).toEqual({ size: "S", because: ["printing"] });
    expect(guessSize("Write 5 pages")?.size).toBe(guessSize("Write five pages")?.size);
  });

  it("gives a second opinion when a size is far off", () => {
    expect(secondOpinion("Make the title slide", "L")).toEqual({ size: "S", because: ["title"] });
    expect(secondOpinion("Write the whole essay", "S")).toEqual({ size: "L", because: ["whole", "essay"] });
    expect(secondOpinion("Make the title slide", "M")).toBeNull();
    expect(secondOpinion("Make the title slide", "S")).toBeNull();
    expect(secondOpinion("asdf", "L")).toBeNull();
  });

  it("only learns from the examples it gets", () => {
    const model = learnSizes({ S: ["Feed the fish"], M: ["Clean the tank"], L: ["Build the aquarium"] });
    expect(guessSize("Feed the big fish", model)?.size).toBe("S");
    expect(guessSize("Make the title slide", model)).toBeNull();
  });

  it("is right about tasks it has never seen", () => {
    const { said, right, farOff } = mark(listed(UNSEEN).map(([size, title]) => [size, title, guessSize(title)?.size]));
    expect({ said, right, farOff }).toEqual({ said: 71, right: 67, farOff: 1 });
  });

  // Takes each example out, learns from the others, and asks about the one that is out.
  it("is right about examples it had to do without", () => {
    const tasks = listed(EXAMPLES).map(([size, title]): [TaskSize, string, string | undefined] => {
      const others = { ...EXAMPLES, [size]: EXAMPLES[size].filter((other) => other !== title) };
      return [size, title, guessSize(title, learnSizes(others))?.size];
    });
    const { said, right, farOff } = mark(tasks);
    expect(said / tasks.length).toBeGreaterThan(0.7);
    expect(right / said).toBeGreaterThan(0.83);
    expect(farOff / said).toBeLessThan(0.03);
  }, 60_000);

  it("stays fast and calm with strange text", () => {
    const start = performance.now();
    expect(guessSize("write ".repeat(50_000))).toBeNull();
    guessSize(" ".repeat(100_000));
    expect(performance.now() - start).toBeLessThan(200);
  });
});
