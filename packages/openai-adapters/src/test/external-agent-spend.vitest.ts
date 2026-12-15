import { describe, expect, test } from "vitest";
import { EXTERNAL_AGENTS } from "../apis/externalAgents/agents.js";
import { ExternalAgentApi } from "../apis/externalAgents/ExternalAgentApi.js";
import {
  subtractSpend,
  vibeSessionSpend,
} from "../apis/externalAgents/spend.js";
import type {
  AgentEvent,
  AgentSpend,
  ExternalAgentDefinition,
} from "../apis/externalAgents/types.js";

// Lines as the agents printed them in real runs, trimmed to what matters
const spendOf = (provider: keyof typeof EXTERNAL_AGENTS, lines: unknown[]) => {
  const parse = EXTERNAL_AGENTS[provider].createParser();
  return lines
    .flatMap((line) => parse(line))
    .filter((event) => event.type === "spend");
};

describe("agent spend", () => {
  test("Claude Code: the result's usage and price", () => {
    expect(
      spendOf("claude-code", [
        {
          type: "result",
          total_cost_usd: 0.2184652,
          usage: {
            input_tokens: 4,
            cache_creation_input_tokens: 52913,
            cache_read_input_tokens: 52778,
            output_tokens: 140,
            output_tokens_details: { thinking_tokens: 0 },
          },
        },
      ]),
    ).toEqual([
      {
        type: "spend",
        total: true,
        spend: {
          inputTokens: 105695,
          outputTokens: 140,
          cachedTokens: 52778,
          reasoningTokens: 0,
          costUsd: 0.2184652,
        },
      },
    ]);
  });

  test("Codex: each completed turn", () => {
    expect(
      spendOf("codex", [
        {
          type: "turn.completed",
          usage: {
            input_tokens: 115275,
            cached_input_tokens: 89856,
            output_tokens: 254,
            reasoning_output_tokens: 0,
          },
        },
      ]),
    ).toEqual([
      {
        type: "spend",
        spend: {
          inputTokens: 115275,
          outputTokens: 254,
          cachedTokens: 89856,
          reasoningTokens: undefined,
        },
      },
    ]);
  });

  test("Grok Build and Antigravity: the run's total", () => {
    expect(
      spendOf("grok-build", [
        {
          type: "end",
          sessionId: "b81c",
          usage: {
            input_tokens: 17590,
            cache_read_input_tokens: 54784,
            cache_creation_input_tokens: 0,
            output_tokens: 146,
            reasoning_tokens: 52,
          },
        },
      ])[0],
    ).toMatchObject({
      total: true,
      spend: { inputTokens: 72374, outputTokens: 146, reasoningTokens: 52 },
    });
    expect(
      spendOf("antigravity", [
        {
          event: "result",
          result: {
            status: "SUCCESS",
            usage: {
              input_tokens: 14020,
              output_tokens: 32,
              thinking_tokens: 30,
              cache_read_tokens: 0,
            },
          },
        },
      ])[0],
    ).toMatchObject({
      total: true,
      spend: { inputTokens: 14020, outputTokens: 32, reasoningTokens: 30 },
    });
  });

  test("Pi and OpenCode: each model call, with their price", () => {
    expect(
      spendOf("pi", [
        { type: "message_end", message: { role: "user" } },
        {
          type: "message_end",
          message: {
            role: "assistant",
            usage: {
              input: 100,
              output: 20,
              cacheRead: 50,
              cacheWrite: 0,
              cost: { total: 0.0031 },
            },
          },
        },
      ]),
    ).toEqual([
      {
        type: "spend",
        spend: {
          inputTokens: 150,
          outputTokens: 20,
          cachedTokens: 50,
          costUsd: 0.0031,
        },
      },
    ]);
    expect(
      spendOf("opencode", [
        {
          type: "step_finish",
          part: {
            type: "step-finish",
            cost: 0.002,
            tokens: {
              input: 900,
              output: 40,
              reasoning: 10,
              cache: { read: 100, write: 0 },
            },
          },
        },
      ])[0],
    ).toMatchObject({
      spend: { inputTokens: 1000, outputTokens: 50, costUsd: 0.002 },
    });
  });

  test("Mistral Vibe: the session's total, so a resumed run is the difference", () => {
    const after = vibeSessionSpend({
      entry: {
        session: {
          tokenUsage: {
            inputTokens: 30000,
            outputTokens: 300,
            cachedInputTokens: 3456,
          },
        },
      },
    })!;
    expect(
      subtractSpend(after, {
        inputTokens: 10883,
        outputTokens: 3,
        cachedTokens: 3456,
      }),
    ).toEqual({
      inputTokens: 19117,
      outputTokens: 297,
      cachedTokens: 0,
      reasoningTokens: undefined,
      costUsd: undefined,
    });
  });

  test("a run's spend ends the reply as OpenAI usage with the price", async () => {
    const events: AgentEvent[] = [
      { type: "text", text: "ok" },
      {
        type: "spend",
        spend: { inputTokens: 10, outputTokens: 2, costUsd: 0.01 },
      },
      {
        type: "spend",
        spend: { inputTokens: 5, outputTokens: 1, costUsd: 0.02 },
      },
    ];
    const agent: ExternalAgentDefinition = {
      displayName: "Fake",
      command: process.execPath,
      installUrl: "https://example.invalid",
      args: () => [
        "-e",
        `console.log(${JSON.stringify(JSON.stringify({ events }))})`,
      ],
      stdin: () => "",
      createParser: () => (line) => line.events as AgentEvent[],
    };
    const api = new ExternalAgentApi({ provider: "opencode" }, agent);
    const usages = [];
    for await (const chunk of api.chatCompletionStream(
      {
        model: "default",
        messages: [{ role: "user", content: "hi" }],
        stream: true,
      },
      new AbortController().signal,
    )) {
      if (chunk.usage) usages.push(chunk.usage);
    }
    expect(usages).toHaveLength(1);
    expect(usages[0]).toMatchObject({
      prompt_tokens: 15,
      completion_tokens: 3,
      total_tokens: 18,
    });
    expect((usages[0] as any).cost_usd).toBeCloseTo(0.03);
  });

  test("a session total read from disk", async () => {
    let reads = 0;
    const totals: AgentSpend[] = [
      // After the first run; before and after the resumed one
      { inputTokens: 100, outputTokens: 10 },
      { inputTokens: 100, outputTokens: 10 },
      { inputTokens: 160, outputTokens: 14 },
    ];
    const agent: ExternalAgentDefinition = {
      displayName: "Fake",
      command: process.execPath,
      installUrl: "https://example.invalid",
      args: () => [
        "-e",
        `console.log(JSON.stringify({ events: [{ type: "session", id: "s1" }, { type: "text", text: "ok" }] }))`,
      ],
      stdin: () => "",
      createParser: () => (line) => line.events as AgentEvent[],
      readSessionSpend: async () => totals[reads++],
    };
    const api = new ExternalAgentApi({ provider: "mistral-vibe" }, agent);
    const run = async (messages: any[]) => {
      const usages = [];
      for await (const chunk of api.chatCompletionStream(
        { model: "default", messages, stream: true },
        new AbortController().signal,
      )) {
        if (chunk.usage) usages.push(chunk.usage);
      }
      return usages;
    };
    // A new session: its whole total is this run
    expect((await run([{ role: "user", content: "a" }]))[0]).toMatchObject({
      prompt_tokens: 100,
    });
    // Resumed: only what this run added
    expect(
      (
        await run([
          { role: "user", content: "a" },
          { role: "assistant", content: "ok" },
          { role: "user", content: "b" },
        ])
      )[0],
    ).toMatchObject({ prompt_tokens: 60, completion_tokens: 4 });
  });
});
