import { describe, expect, it } from "vitest";

import { ChatMessage } from "..";
import { compileChatMessages } from "./countTokens";

function toolLoop(turns: number): ChatMessage[] {
  const messages: ChatMessage[] = [];
  for (let i = 0; i < turns; i++) {
    messages.push({
      role: "assistant",
      content: "",
      toolCalls: [
        {
          id: `call_${i}`,
          type: "function",
          function: { name: "read_file", arguments: `{"filepath":"f${i}"}` },
        },
      ],
    });
    messages.push({
      role: "tool",
      content: `result ${i} `.repeat(250),
      toolCallId: `call_${i}`,
    });
  }
  return messages;
}

// upstream Continue issue 13383: pruning a long tool loop removed the only
// user message, so the model lost its task and Ollama returned a 500.
describe("compileChatMessages in a long tool loop", () => {
  const compile = (msgs: ChatMessage[]) =>
    compileChatMessages({
      modelName: "gpt-4",
      msgs,
      knownContextLength: 4000,
      maxTokens: 1000,
      supportsImages: false,
    });

  it("keeps the user's request when older tool turns are pruned", () => {
    const result = compile([
      { role: "system", content: "You are helpful." },
      { role: "user", content: "Refactor the parser" },
      ...toolLoop(30),
    ]);

    const messages = result.compiledChatMessages;
    expect(result.didPrune).toBe(true);
    expect(messages[0].role).toBe("system");
    expect(messages[1]).toMatchObject({
      role: "user",
      content: "Refactor the parser",
    });
    expect(messages[2].role).toBe("assistant");
    expect(messages.at(-1)?.role).toBe("tool");
  });

  it("keeps the latest user message, not an older one", () => {
    const result = compile([
      { role: "user", content: "First task" },
      ...toolLoop(10),
      { role: "user", content: "Second task" },
      ...toolLoop(20),
    ]);

    const userMessages = result.compiledChatMessages.filter(
      (m) => m.role === "user",
    );
    expect(userMessages.map((m) => m.content)).toEqual(["Second task"]);
  });
});
