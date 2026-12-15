import { describe, expect, it } from "vitest";
import { spendSummary } from "../components/modelSelection/AgentUsageMeter";
import {
  currentUsage,
  formatClock,
  formatTimeUntil,
  formatTokenCount,
  formatUsd,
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

describe("spend formatting", () => {
  it("prints dollars and token counts compactly", () => {
    expect(formatUsd(0)).toBe("$0");
    expect(formatUsd(0.0042)).toBe("$0.004");
    expect(formatUsd(0.2184)).toBe("$0.22");
    expect(formatUsd(12.4)).toBe("$12.40");
    expect(formatTokenCount(950)).toBe("950");
    expect(formatTokenCount(1234)).toBe("1.2k");
    expect(formatTokenCount(48_200)).toBe("48k");
    expect(formatTokenCount(1_250_000)).toBe("1.3M");
  });

  it("says when only some runs were priced", () => {
    expect(
      spendSummary({
        promptTokens: 12_300,
        generatedTokens: 1_200,
        costUsd: 0.31,
        calls: 4,
        pricedCalls: 4,
      }),
    ).toBe("12k in · 1.2k out · $0.31");
    expect(
      spendSummary({
        promptTokens: 500,
        generatedTokens: 20,
        costUsd: 0.05,
        calls: 3,
        pricedCalls: 1,
      }),
    ).toBe("500 in · 20 out · $0.05 for 1 of 3 runs");
  });
});
