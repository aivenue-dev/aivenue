import { describe, expect, test } from "vitest";
import {
  listExternalAgentModels,
  parseAgentModels,
} from "../apis/externalAgents/models.js";

describe("external agent model lists", () => {
  test("Claude Code offers its model aliases without running anything", async () => {
    const models = await listExternalAgentModels("claude-code");
    expect(models.map((model) => model.id)).toEqual([
      "fable",
      "opus",
      "sonnet",
      "haiku",
    ]);
  });

  test("Codex: listed models, in priority order", () => {
    const stdout = JSON.stringify({
      models: [
        { slug: "b", display_name: "B", visibility: "list", priority: 2 },
        { slug: "hidden", visibility: "hide", priority: 0 },
        { slug: "a", display_name: "A", visibility: "list", priority: 1 },
      ],
    });
    expect(parseAgentModels("codex", stdout)).toEqual([
      { id: "a", name: "A" },
      { id: "b", name: "B" },
    ]);
  });

  test("Grok Build: the lines after the heading, default included", () => {
    const stdout =
      "You are logged in.\n\nDefault model: grok-4.7\n\nAvailable models:\n  * grok-4.7 (default)\n    grok-4.7-fast\n";
    expect(parseAgentModels("grok-build", stdout).map((m) => m.id)).toEqual([
      "grok-4.7",
      "grok-4.7-fast",
    ]);
  });

  test("Antigravity: id and name separated by a tab", () => {
    const stdout =
      "Fetching available models...\ngemini-x-high\tGemini X (High)\n";
    expect(parseAgentModels("antigravity", stdout)).toEqual([
      { id: "gemini-x-high", name: "Gemini X (High)" },
    ]);
  });

  test("OpenCode: provider/model per line", () => {
    expect(
      parseAgentModels("opencode", "opencode/big-pickle\nanthropic/claude\n"),
    ).toEqual([
      { id: "opencode/big-pickle", name: "opencode/big-pickle" },
      { id: "anthropic/claude", name: "anthropic/claude" },
    ]);
  });

  test("Pi: provider/model from the table, nothing from a warning", () => {
    const table =
      "provider   model     context  max-out\nanthropic  claude-x  1M       128K\n";
    expect(parseAgentModels("pi", table)).toEqual([
      { id: "anthropic/claude-x", name: "anthropic/claude-x" },
    ]);
    expect(
      parseAgentModels("pi", "Warning: No models available. Use /login"),
    ).toEqual([]);
  });

  test("Mistral Vibe can't list its models", async () => {
    expect(await listExternalAgentModels("mistral-vibe")).toEqual([]);
  });
});
