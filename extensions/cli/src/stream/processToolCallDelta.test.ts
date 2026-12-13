import { describe, expect, it } from "vitest";

import type { ToolCall } from "../tools/types.js";

import { processToolCallDelta } from "./streamChatResponse.helpers.js";

function stream(deltas: any[]) {
  const toolCalls = new Map<string, ToolCall>();
  const indexToId = new Map<number, string>();
  for (const delta of deltas) {
    processToolCallDelta(delta, toolCalls, indexToId);
  }
  return [...toolCalls.values()];
}

describe("processToolCallDelta", () => {
  it("keeps a tool call whose deltas never carry an id", () => {
    const calls = stream([
      { index: 0, function: { name: "Read", arguments: '{"filepath":' } },
      { index: 0, function: { arguments: '"convex/schema.ts"}' } },
    ]);

    expect(calls).toHaveLength(1);
    expect(calls[0].id).toMatch(/^call_0_/);
    expect(calls[0].name).toBe("Read");
    expect(calls[0].arguments).toEqual({ filepath: "convex/schema.ts" });
  });

  it("keeps parallel calls apart by index", () => {
    const calls = stream([
      { index: 0, id: "call_A", function: { name: "a", arguments: "" } },
      { index: 1, id: "call_B", function: { name: "b", arguments: "" } },
      { index: 0, function: { arguments: '{"x":"A"}' } },
      { index: 1, function: { arguments: '{"x":"B"}' } },
    ]);

    expect(calls.map((c) => [c.id, c.arguments])).toEqual([
      ["call_A", { x: "A" }],
      ["call_B", { x: "B" }],
    ]);
  });
});
