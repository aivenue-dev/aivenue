import { describe, expect, test } from "vitest";
import {
  EXTERNAL_AGENTS,
  parseClaudeRateLimit,
} from "../apis/externalAgents/agents.js";
import { lastCodexRateLimits } from "../apis/externalAgents/codexUsage.js";
import { ExternalAgentApi } from "../apis/externalAgents/ExternalAgentApi.js";
import type {
  AgentEvent,
  ExternalAgentDefinition,
} from "../apis/externalAgents/types.js";
import {
  getExternalAgentUsage,
  isUsageLimitMessage,
  parseResetTime,
} from "../apis/externalAgents/usage.js";

// 2026-12-15 10:00 local time
const NOW = new Date(2026, 11, 15, 10, 0, 0).getTime();

describe("usage limit messages", () => {
  test("recognizes the agents' limit errors and nothing else", () => {
    for (const message of [
      "You've hit your usage limit. Upgrade to Pro or try again at 3:05 PM.",
      "Claude AI usage limit reached|1797382771",
      "You've hit your limit · resets 3pm (Europe/Paris)",
      "5-hour limit reached ∙ resets 3pm",
      "Your workspace is out of credits. Add credits to continue.",
    ]) {
      expect(isUsageLimitMessage(message), message).toBe(true);
    }
    for (const message of [
      "not signed in",
      "Message exceeds context limit",
      "Codex exited with code 1: boom",
    ]) {
      expect(isUsageLimitMessage(message), message).toBe(false);
    }
  });

  test("reads when the limit lifts", () => {
    expect(parseResetTime("usage limit reached|1797382771", NOW)).toBe(
      1797382771000,
    );
    expect(parseResetTime("try again in 2 hours 5 minutes.", NOW)).toBe(
      NOW + 2 * 3_600_000 + 5 * 60_000,
    );
    expect(parseResetTime("resets in 3h 20m", NOW)).toBe(
      NOW + 3 * 3_600_000 + 20 * 60_000,
    );
    expect(parseResetTime("or try again at 3:05 PM.", NOW)).toBe(
      new Date(2026, 11, 15, 15, 5).getTime(),
    );
    expect(
      parseResetTime("You've hit your limit · resets 3pm (Europe/Paris)", NOW),
    ).toBe(new Date(2026, 11, 15, 15, 0).getTime());
    // Earlier than now: tomorrow
    expect(parseResetTime("try again at 9:30 AM.", NOW)).toBe(
      new Date(2026, 11, 16, 9, 30).getTime(),
    );
    expect(parseResetTime("try again at Dec 17th, 2026 3:05 PM.", NOW)).toBe(
      new Date(2026, 11, 17, 15, 5).getTime(),
    );
    expect(parseResetTime("You've hit your usage limit.", NOW)).toBeUndefined();
  });
});

describe("agent usage", () => {
  test("Claude Code rate limit events become usage windows", () => {
    expect(
      parseClaudeRateLimit({
        status: "allowed_warning",
        resetsAt: 1797382771,
        rateLimitType: "five_hour",
        utilization: 0.82,
      }),
    ).toEqual({
      window: "5-hour",
      usedPercent: 82,
      resetsAt: 1797382771000,
      reached: false,
    });
    const parse = EXTERNAL_AGENTS["claude-code"].createParser();
    expect(
      parse({
        type: "rate_limit_event",
        rate_limit_info: { status: "rejected", rateLimitType: "seven_day" },
      }),
    ).toEqual([
      {
        type: "usage",
        limits: [{ window: "Weekly", reached: true }],
      },
    ]);
  });

  test("reads the last rate limit snapshot in a Codex session log", () => {
    const snapshot = (used: number) =>
      JSON.stringify({
        type: "event_msg",
        payload: {
          type: "token_count",
          rate_limits: {
            primary: {
              used_percent: used,
              window_minutes: 300,
              resets_at: 1797382771,
            },
            secondary: {
              used_percent: 4,
              window_minutes: 10080,
              resets_at: 1797969571,
            },
          },
        },
      });
    const log = [snapshot(10), '{"type":"event_msg"}', snapshot(100), ""].join(
      "\n",
    );
    expect(lastCodexRateLimits(log)).toEqual([
      {
        window: "5-hour",
        usedPercent: 100,
        resetsAt: 1797382771000,
        reached: true,
      },
      {
        window: "Weekly",
        usedPercent: 4,
        resetsAt: 1797969571000,
        reached: false,
      },
    ]);
    expect(lastCodexRateLimits('{"type":"x"}')).toBeUndefined();
  });

  test("a refused run records the limit, a later run clears it", async () => {
    const agent = (events: AgentEvent[]): ExternalAgentDefinition => ({
      displayName: "Fake",
      command: process.execPath,
      installUrl: "https://example.invalid",
      args: () => [
        "-e",
        `console.log(${JSON.stringify(JSON.stringify({ events }))})`,
      ],
      stdin: () => "",
      createParser: () => (line) => line.events as AgentEvent[],
    });
    const run = async (api: ExternalAgentApi) => {
      for await (const _ of api.chatCompletionStream(
        {
          model: "default",
          messages: [{ role: "user", content: "hi" }],
          stream: true,
        },
        new AbortController().signal,
      )) {
        // Drain
      }
    };

    const refused = new ExternalAgentApi(
      { provider: "pi" },
      agent([
        {
          type: "usage",
          limits: [
            {
              window: "5-hour",
              usedPercent: 100,
              resetsAt: Date.now() + 3_600_000,
              reached: true,
            },
          ],
        },
        { type: "error", message: "You've hit your usage limit." },
      ]),
    );
    await expect(run(refused)).rejects.toThrow("usage limit");
    const usage = getExternalAgentUsage("pi");
    expect(usage?.limitMessage).toBe("Fake: You've hit your usage limit.");
    // No time in the message: the used-up window's reset
    expect(usage?.limitedUntil).toBe(usage?.limits[0].resetsAt);

    await run(
      new ExternalAgentApi(
        { provider: "pi" },
        agent([{ type: "text", text: "ok" }]),
      ),
    );
    expect(getExternalAgentUsage("pi")?.limitMessage).toBeUndefined();
  });
});
