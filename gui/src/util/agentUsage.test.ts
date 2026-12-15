import { describe, expect, it } from "vitest";
import {
  currentUsage,
  formatClock,
  formatTimeUntil,
  tightestWindow,
} from "./agentUsage";

const NOW = new Date(2026, 11, 15, 10, 0).getTime();

describe("agent usage", () => {
  it("says how long until a reset", () => {
    expect(formatTimeUntil(NOW + 20_000, NOW)).toBe("1m");
    expect(formatTimeUntil(NOW - 1, NOW)).toBe("under a minute");
    expect(formatTimeUntil(NOW + 72 * 60_000, NOW)).toBe("1h 12m");
    expect(formatTimeUntil(NOW + 120 * 60_000, NOW)).toBe("2h");
    expect(formatTimeUntil(NOW + (51 * 60 + 5) * 60_000, NOW)).toBe("2d 3h");
  });

  it("adds the day to a reset that isn't today", () => {
    const today = formatClock(new Date(2026, 11, 15, 15, 5).getTime(), NOW);
    const later = formatClock(new Date(2026, 11, 17, 15, 5).getTime(), NOW);
    expect(later.endsWith(today)).toBe(true);
    expect(later.length).toBeGreaterThan(today.length);
  });

  it("starts a window over once its reset has passed", () => {
    expect(
      currentUsage(
        [
          {
            window: "5-hour",
            usedPercent: 100,
            resetsAt: NOW - 1,
            reached: true,
          },
          {
            window: "Weekly",
            usedPercent: 40,
            resetsAt: NOW + 1,
            reached: false,
          },
        ],
        NOW,
      ),
    ).toEqual([
      { window: "5-hour", usedPercent: 0, resetsAt: undefined, reached: false },
      { window: "Weekly", usedPercent: 40, resetsAt: NOW + 1, reached: false },
    ]);
  });

  it("shows the window closest to running out", () => {
    expect(
      tightestWindow([
        { window: "5-hour", usedPercent: 30, reached: false },
        { window: "Weekly", usedPercent: 70, reached: false },
        { window: "Opus", reached: true },
      ])?.window,
    ).toBe("Opus");
    expect(
      tightestWindow([
        { window: "5-hour", usedPercent: 30, reached: false },
        { window: "Weekly", usedPercent: 70, reached: false },
      ])?.window,
    ).toBe("Weekly");
    expect(tightestWindow([])).toBeUndefined();
  });
});
