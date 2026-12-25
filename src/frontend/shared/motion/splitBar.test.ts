import { describe, expect, it } from "vitest";
import { splitBar } from "./splitBar";

describe("splitBar", () => {
  it("puts the parts next to each other", () => {
    expect(splitBar([1, 2, 1])).toEqual([
      { "--start": 0, "--share": 0.25, "--gaps": 2, "--gaps-before": 0 },
      { "--start": 0.25, "--share": 0.5, "--gaps": 2, "--gaps-before": 1 },
      { "--start": 0.75, "--share": 0.25, "--gaps": 2, "--gaps-before": 2 },
    ]);
  });

  it("leaves no gap for somebody without a share", () => {
    const [, nothing, last] = splitBar([1, 0, 1]);
    expect(nothing).toEqual({ "--start": 0.5, "--share": 0, "--gaps": 1, "--gaps-before": 1 });
    expect(last).toEqual({ "--start": 0.5, "--share": 0.5, "--gaps": 1, "--gaps-before": 1 });
  });
});
