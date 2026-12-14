import { describe, expect, it } from "vitest";

import {
  Antigravity,
  ClaudeCode,
  Codex,
  GrokBuild,
  MistralVibe,
} from "./ExternalAgents.js";

describe("installed agents", () => {
  // A template would send the chat down the plain-completion path, which
  // agents don't have ("Not implemented")
  it.each([
    [ClaudeCode, "default"],
    [Codex, "gpt-5.5-codex"],
    [GrokBuild, "default"],
    [Antigravity, "default"],
    [MistralVibe, "mistral-medium"],
  ])("%o gets the whole conversation untemplated", (Agent, model) => {
    const llm = new Agent({ model });
    expect(llm.templateMessages).toBeUndefined();
  });
});
