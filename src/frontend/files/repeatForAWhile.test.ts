import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { repeatForAWhile } from "./repeatForAWhile";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("repeatForAWhile", () => {
  it("refreshes every 3 seconds and gives up after a minute", () => {
    const refresh = vi.fn();
    repeatForAWhile(refresh, () => false);
    vi.advanceTimersByTime(9_000);
    expect(refresh).toHaveBeenCalledTimes(3);
    vi.advanceTimersByTime(10 * 60_000);
    expect(refresh).toHaveBeenCalledTimes(20);
  });

  it("rests while the tab is hidden and carries on afterwards", () => {
    const refresh = vi.fn();
    let hidden = true;
    repeatForAWhile(refresh, () => hidden);
    vi.advanceTimersByTime(30_000);
    expect(refresh).not.toHaveBeenCalled();
    hidden = false;
    vi.advanceTimersByTime(3_000);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("stops when asked", () => {
    const refresh = vi.fn();
    const stop = repeatForAWhile(refresh, () => false);
    stop();
    vi.advanceTimersByTime(60_000);
    expect(refresh).not.toHaveBeenCalled();
  });
});
