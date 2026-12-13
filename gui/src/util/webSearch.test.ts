import { BuiltInToolNames } from "core/tools/builtIn";
import { describe, expect, it } from "vitest";

import { selectActiveTools } from "../redux/selectors/selectActiveTools";
import { selectWebSearchSettings } from "./webSearch";

const tool = (name: string, readonly = true) =>
  ({
    type: "function",
    function: { name },
    group: "Built-In",
    readonly,
    displayTitle: name,
  }) as any;

const tools = [
  tool(BuiltInToolNames.SearchWeb),
  tool(BuiltInToolNames.FetchUrlContent),
  tool(BuiltInToolNames.ReadFile),
  tool(BuiltInToolNames.EditExistingFile, false),
];
const names = (list: any[]) => list.map((t) => t.function.name);

describe("selectActiveTools with web search", () => {
  const select = selectActiveTools.resultFunc;

  it("offers only search and fetch in chat mode when search is on", () => {
    expect(names(select("chat", tools, {}, {}, "web"))).toEqual([
      BuiltInToolNames.SearchWeb,
      BuiltInToolNames.FetchUrlContent,
    ]);
    expect(select("chat", tools, {}, {}, "off")).toEqual([]);
  });

  it("drops search_web when search is off", () => {
    expect(names(select("agent", tools, {}, {}, "off"))).not.toContain(
      BuiltInToolNames.SearchWeb,
    );
    expect(names(select("agent", tools, {}, {}, "deep"))).toContain(
      BuiltInToolNames.SearchWeb,
    );
  });

  it("respects a disabled search_web policy", () => {
    expect(
      select(
        "chat",
        tools,
        { [BuiltInToolNames.SearchWeb]: "disabled" },
        {},
        "web",
      ),
    ).toEqual([]);
  });
});

describe("selectWebSearchSettings", () => {
  const settings = selectWebSearchSettings.resultFunc;
  const claude = {
    title: "Claude Code",
    underlyingProviderName: "claude-code",
  } as any;
  const grok = { title: "Grok", underlyingProviderName: "grok-build" } as any;
  const ollama = { title: "Llama", underlyingProviderName: "ollama" } as any;

  it("defaults agents to their own search and offers the backend when supported", () => {
    const result = settings(claude, "searxng", {}, "web");
    expect(result.sources).toEqual(["agent", "aivenue"]);
    expect(result.source).toBe("agent");
    expect(result.agentName).toBe("Claude Code");
    expect(result.backendName).toBe("SearXNG");
  });

  it("remembers the chosen source per model", () => {
    expect(
      settings(claude, "brave", { "Claude Code": "aivenue" }, "web").source,
    ).toBe("aivenue");
  });

  it("gives agents without per-run MCP support only their own search", () => {
    expect(settings(grok, "tavily", {}, "web").sources).toEqual(["agent"]);
  });

  it("gives other models the backend, or nothing without one", () => {
    expect(settings(ollama, "searxng", {}, "web").sources).toEqual(["aivenue"]);
    expect(settings(ollama, undefined, {}, "web").sources).toEqual([]);
  });
});
