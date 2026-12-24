import { describe, expect, it } from "vitest";
import { groupAnswers, numbersChanged, parseSeenPercents, seenPercents, type Percents } from "./confirmations";

const MAYA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const LEO = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const SAM = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

const SEEN: Percents = { [MAYA]: 50, [LEO]: 30, [SAM]: 20 };

describe("numbersChanged", () => {
  it("lets 3 percent pass, but not 4", () => {
    expect(numbersChanged(SEEN, { [MAYA]: 47, [LEO]: 33, [SAM]: 20 })).toBe(false);
    expect(numbersChanged(SEEN, { [MAYA]: 46, [LEO]: 32, [SAM]: 22 })).toBe(true);
  });

  it("notices when someone joined, left or was swapped", () => {
    expect(numbersChanged(SEEN, { ...SEEN, zoe: 0 })).toBe(true);
    expect(numbersChanged(SEEN, { [MAYA]: 50, [LEO]: 30 })).toBe(true);
    expect(numbersChanged(SEEN, { [MAYA]: 50, [LEO]: 30, zoe: 20 })).toBe(true);
  });
});

describe("what the form sends", () => {
  it("comes back the same", () => {
    expect(parseSeenPercents(seenPercents(SEEN))).toEqual(SEEN);
  });

  it("leaves out anything that isn't a person and a percent", () => {
    expect(parseSeenPercents([`${MAYA}:50`, `${LEO}:`, LEO, "maya:50", `${SAM}:-1`, 7])).toEqual({ [MAYA]: 50 });
  });
});

describe("groupAnswers", () => {
  const members = [
    { userId: MAYA, name: "Maya" },
    { userId: LEO, name: "Leo" },
    { userId: SAM, name: "Sam" },
  ];
  const answers = (percents: Percents | null) =>
    groupAnswers(members, LEO, {
      confirmations: [
        { userId: MAYA, shares: SEEN },
        { userId: "left", shares: SEEN },
      ],
      comments: [{ userId: SAM }, { userId: SAM }, { userId: null }],
      percents,
    });

  it("lists everyone in the group, in order", () => {
    expect(answers(SEEN)).toEqual([
      { userId: MAYA, name: "Maya", index: 0, isViewer: false, confirmed: "yes", commented: false },
      { userId: LEO, name: "Leo", index: 1, isViewer: true, confirmed: "no", commented: false },
      { userId: SAM, name: "Sam", index: 2, isViewer: false, confirmed: "no", commented: true },
    ]);
  });

  it("marks a yes from before the numbers changed", () => {
    expect(answers({ [MAYA]: 40, [LEO]: 40, [SAM]: 20 })[0].confirmed).toBe("changed");
    expect(answers(null)[0].confirmed).toBe("changed");
  });
});
