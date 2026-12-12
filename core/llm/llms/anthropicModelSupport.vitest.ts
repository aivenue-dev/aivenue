import { describe, expect, test } from "vitest";
import Anthropic from "./Anthropic.js";
import {
  getAnthropicThinking,
  rejectsForcedToolChoice,
  usesAdaptiveThinking,
} from "./anthropicModelSupport.js";

describe("anthropicModelSupport", () => {
  test("only Opus 4.7 and later use adaptive thinking", () => {
    for (const model of [
      "claude-opus-4-7",
      "claude-opus-4-8",
      "claude-opus-5",
      "claude-opus-5-5",
      "claude-sonnet-5",
      "claude-sonnet-5-5",
      "claude-haiku-5-5",
      "claude-fable-5-2",
      "us.anthropic.claude-opus-4-7",
    ]) {
      expect(usesAdaptiveThinking(model), model).toBe(true);
    }
    for (const model of [
      "claude-opus-4-6",
      "claude-sonnet-4-6",
      "claude-haiku-4-5-20251001",
      "claude-sonnet-4-20250514",
      "claude-opus-4-5@20251101",
      "claude-3-7-sonnet-latest",
      "gpt-4o",
      undefined,
    ]) {
      expect(usesAdaptiveThinking(model), String(model)).toBe(false);
    }
  });

  test("thinking parameter per model", () => {
    expect(getAnthropicThinking("claude-sonnet-4-6", true, 2048)).toEqual({
      type: "enabled",
      budget_tokens: 2048,
    });
    expect(getAnthropicThinking("claude-sonnet-4-6", false, 2048)).toBe(
      undefined,
    );
    expect(getAnthropicThinking("claude-opus-4-8", true, 2048)).toEqual({
      type: "adaptive",
    });
    expect(getAnthropicThinking("claude-opus-4-8", undefined, 2048)).toBe(
      undefined,
    );
    expect(getAnthropicThinking("claude-opus-5", false, 2048)).toEqual({
      type: "disabled",
    });
    // Thinking can't be turned off on Opus 5.5 or Fable
    expect(getAnthropicThinking("claude-opus-5-5", false, 2048)).toBe(
      undefined,
    );
    expect(getAnthropicThinking("claude-fable-5-2", false, 2048)).toBe(
      undefined,
    );
    expect(getAnthropicThinking("claude-sonnet-5-5", false, 2048)).toEqual({
      type: "between_tools",
    });
  });

  test("forced tool choice", () => {
    expect(rejectsForcedToolChoice("claude-opus-5-5")).toBe(true);
    expect(rejectsForcedToolChoice("claude-sonnet-5-5")).toBe(true);
    expect(rejectsForcedToolChoice("claude-fable-5-1")).toBe(true);
    expect(rejectsForcedToolChoice("claude-fable-5")).toBe(false);
    expect(rejectsForcedToolChoice("claude-opus-5")).toBe(false);
    expect(rejectsForcedToolChoice("claude-sonnet-4-6")).toBe(false);
  });

  test("Anthropic request drops sampling params on new models", () => {
    const llm = new Anthropic({ apiKey: "k", model: "claude-opus-5-5" });
    const args = llm.convertArgs({
      model: "claude-opus-5-5",
      temperature: 0.5,
      topP: 0.9,
      topK: 40,
      reasoning: true,
      toolChoice: {
        type: "function",
        function: { name: "edit" },
      },
    } as any);
    expect(args.temperature).toBeUndefined();
    expect(args.top_p).toBeUndefined();
    expect(args.top_k).toBeUndefined();
    expect(args.thinking).toEqual({ type: "adaptive" });
    expect(args.tool_choice).toEqual({ type: "auto" });

    const old = llm.convertArgs({
      model: "claude-sonnet-4-6",
      temperature: 0.5,
      reasoning: true,
      reasoningBudgetTokens: 4000,
    } as any);
    expect(old.temperature).toBe(0.5);
    expect(old.thinking).toEqual({ type: "enabled", budget_tokens: 4000 });
  });
});
