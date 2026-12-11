import { ChatMessage } from "core";
import { describe, expect, it } from "vitest";
import { ChatHistoryItemWithMessageId, sessionSlice } from "./sessionSlice";

function initialState() {
  return {
    ...sessionSlice.getInitialState(),
    history: [
      {
        message: { role: "user" as const, content: "go", id: "user-1" },
        contextItems: [],
      },
    ] as ChatHistoryItemWithMessageId[],
  };
}

function toolCallDelta(
  index: number,
  args: string,
  id?: string,
  name?: string,
): ChatMessage {
  return {
    role: "assistant",
    content: "",
    toolCalls: [
      { id, index, type: "function", function: { name, arguments: args } },
    ],
  };
}

describe("streamUpdate with parallel tool calls", () => {
  it("applies fragments without an id to the call with the same index", () => {
    const state = sessionSlice.reducer(
      initialState(),
      sessionSlice.actions.streamUpdate([
        toolCallDelta(0, "", "call_A", "tool_a"),
        toolCallDelta(1, "", "call_B", "tool_b"),
        toolCallDelta(0, '{"target":"A_ONLY"}'),
        toolCallDelta(1, '{"target":"B_ONLY"}'),
      ]),
    );

    const calls = state.history.at(-1)!.toolCallStates!;
    expect(
      calls.map((c) => [c.toolCallId, c.toolCall.function.arguments]),
    ).toEqual([
      ["call_A", '{"target":"A_ONLY"}'],
      ["call_B", '{"target":"B_ONLY"}'],
    ]);
  });
});
