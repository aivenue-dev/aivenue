import { describe, expect, it } from "vitest";

import type { ToolCall } from "../tools/types.js";

import {
  ensureUniqueToolCallIds,
  MAX_IDENTICAL_TOOL_CALL_TURNS,
  RepeatedToolCallGuard,
} from "./toolCallGuards.js";

function call(id: string, command: string): ToolCall {
  const args = { command };
  return {
    id,
    name: "Bash",
    arguments: args,
    argumentsStr: JSON.stringify(args),
    startNotified: false,
  };
}

// upstream Continue issue 12626: a provider reusing a tool call id left
// several results for one id in the conversation.
describe("ensureUniqueToolCallIds", () => {
  it("renames ids already used earlier in the conversation", () => {
    const history = [
      {
        message: { role: "assistant", content: "" },
        contextItems: [],
        toolCallStates: [{ toolCallId: "dup_id_0001" }],
      },
    ] as any;
    const calls = [call("dup_id_0001", "ls"), call("fresh", "pwd")];

    ensureUniqueToolCallIds(calls, history);

    expect(calls[0].id).not.toBe("dup_id_0001");
    expect(calls[0].id.startsWith("dup_id_0001_")).toBe(true);
    expect(calls[1].id).toBe("fresh");
  });

  it("renames an id repeated within one response", () => {
    const calls = [call("same", "ls"), call("same", "pwd")];
    ensureUniqueToolCallIds(calls, []);
    expect(new Set(calls.map((c) => c.id)).size).toBe(2);
  });
});

// upstream Continue issue 12702: the same tool call was run again and
// again when the model kept repeating it.
describe("RepeatedToolCallGuard", () => {
  it(`stops at the ${MAX_IDENTICAL_TOOL_CALL_TURNS}rd identical turn in a row`, () => {
    const guard = new RepeatedToolCallGuard();
    guard.check([call("a", "printf x >> log")]);
    guard.check([call("b", "printf x >> log")]);
    expect(() => guard.check([call("c", "printf x >> log")])).toThrow(
      /same tool calls/,
    );
  });

  it("allows repeating a call when something else happened in between", () => {
    const guard = new RepeatedToolCallGuard();
    for (let i = 0; i < 5; i++) {
      guard.check([call(`t${i}`, "npm test")]);
      guard.check([call(`e${i}`, `edit ${i}`)]);
    }
  });

  it("resets when a turn has no tool calls", () => {
    const guard = new RepeatedToolCallGuard();
    guard.check([call("a", "ls")]);
    guard.check([call("b", "ls")]);
    guard.check([]);
    guard.check([call("c", "ls")]);
    guard.check([call("d", "ls")]);
  });
});
