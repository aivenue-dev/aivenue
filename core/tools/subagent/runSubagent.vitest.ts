import { describe, expect, it } from "vitest";

import { ChatMessage, ILLM, Tool, ToolExtras } from "../..";
import {
  isSkillPathSearched,
  parseSubagentFile,
  uniqueByName,
} from "../../config/markdown/agentFolders";
import { BuiltInToolNames } from "../builtIn";
import { collectTurn, runSubagent, subagentTools } from "./runSubagent";

function fakeLlm(turns: ChatMessage[][]): ILLM & { seen: ChatMessage[][] } {
  const seen: ChatMessage[][] = [];
  let turn = 0;
  return {
    seen,
    async *streamChat(messages: ChatMessage[]) {
      seen.push([...messages]);
      for (const chunk of turns[turn++] ?? []) {
        yield chunk;
      }
    },
  } as unknown as ILLM & { seen: ChatMessage[][] };
}

const lsTool = {
  type: "function",
  readonly: true,
  function: { name: BuiltInToolNames.LSTool, parameters: {} },
  defaultToolPolicy: "allowedWithoutPermission",
} as unknown as Tool;

const terminalTool = {
  type: "function",
  readonly: false,
  function: { name: BuiltInToolNames.RunTerminalCommand, parameters: {} },
} as unknown as Tool;

const agent = {
  name: "explorer",
  description: "Finds code",
  prompt: "You find code.",
  path: "/home/me/.claude/agents/explorer.md",
  source: "Claude Code",
};

describe("parseSubagentFile", () => {
  it("reads a Claude Code agent", () => {
    const parsed = parseSubagentFile(
      "---\nname: reviewer\ndescription: Reviews diffs\ntools: Read, Grep\nmodel: sonnet\n---\n\nYou review code.",
      "/home/me/.claude/agents/reviewer.md",
      "Claude Code",
    );
    expect(parsed).toMatchObject({
      name: "reviewer",
      description: "Reviews diffs",
      prompt: "You review code.",
    });
  });

  it("names an OpenCode agent after its file and skips main agents", () => {
    expect(
      parseSubagentFile(
        "---\ndescription: Writes docs\nmode: subagent\n---\nWrite docs.",
        "/p/.opencode/agents/docs-writer.md",
        "OpenCode",
      )?.name,
    ).toBe("docs-writer");
    expect(
      parseSubagentFile(
        "---\ndescription: Plans\nmode: primary\n---\nPlan.",
        "/p/.opencode/agents/plan.md",
        "OpenCode",
      ),
    ).toBeUndefined();
  });

  it("skips files without a description", () => {
    expect(
      parseSubagentFile("# Notes\n\nJust notes", "/p/a.md", "Cursor"),
    ).toBeUndefined();
  });
});

describe("skill folders", () => {
  it("skips hidden folders and deep paths", () => {
    expect(isSkillPathSearched("/pdf/SKILL.md")).toBe(true);
    expect(isSkillPathSearched("/synced/abc/pdf/SKILL.md")).toBe(true);
    expect(isSkillPathSearched("/.system/imagegen/SKILL.md")).toBe(false);
    expect(isSkillPathSearched("/a/b/c/d/SKILL.md")).toBe(false);
  });

  it("keeps the first of each name", () => {
    expect(
      uniqueByName([
        { name: "pdf", source: "Aivenue" },
        { name: "PDF", source: "Claude Code" },
        { name: "docx", source: "Codex" },
      ]),
    ).toEqual([
      { name: "pdf", source: "Aivenue" },
      { name: "docx", source: "Codex" },
    ]);
  });
});

describe("collectTurn", () => {
  it("joins streamed tool-call fragments by index", async () => {
    const llm = fakeLlm([
      [
        { role: "assistant", content: "Looking" },
        {
          role: "assistant",
          content: "",
          toolCalls: [
            { index: 0, id: "a", function: { name: "ls", arguments: '{"di' } },
          ],
        },
        {
          role: "assistant",
          content: "",
          toolCalls: [{ index: 0, function: { arguments: 'rPath":"src"}' } }],
        },
      ],
    ]);
    const turn = await collectTurn(llm, [], new AbortController().signal, []);
    expect(turn.content).toBe("Looking");
    expect(turn.toolCalls).toEqual([
      {
        id: "a",
        type: "function",
        function: { name: "ls", arguments: '{"dirPath":"src"}' },
      },
    ]);
  });
});

describe("runSubagent", () => {
  it("offers only built-in tools that read", () => {
    expect(subagentTools([lsTool, terminalTool])).toEqual([lsTool]);
  });

  it("runs tools until the agent reports", async () => {
    const llm = fakeLlm([
      [
        {
          role: "assistant",
          content: "",
          toolCalls: [
            {
              index: 0,
              id: "c1",
              function: { name: "ls", arguments: '{"dirPath":"src"}' },
            },
            {
              index: 1,
              id: "c2",
              function: {
                name: "run_terminal_command",
                arguments: '{"command":"rm -rf /"}',
              },
            },
          ],
        },
      ],
      [{ role: "assistant", content: "Auth lives in src/auth.ts." }],
    ]);
    const extras = {
      llm,
      ide: { getWorkspaceDirs: async () => ["file:///repo"] },
      config: { tools: [lsTool, terminalTool] },
      fetch,
    } as unknown as ToolExtras;

    const result = await runSubagent(agent, "Where is auth?", extras);

    expect(result).toBe("Auth lives in src/auth.ts.");
    const [first, second] = llm.seen;
    expect(first[0]).toMatchObject({ role: "system" });
    expect(first[1]).toEqual({ role: "user", content: "Where is auth?" });
    const toolResults = second.filter((m) => m.role === "tool");
    expect(toolResults).toHaveLength(2);
    expect(toolResults[1].content).toContain("can only read");
  });
});
