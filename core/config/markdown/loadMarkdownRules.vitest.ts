import { describe, expect, it, vi } from "vitest";

vi.mock("../loadLocalAssistants", () => ({
  getAllDotAivenueDefinitionFiles: vi.fn().mockResolvedValue([]),
}));

import { loadMarkdownRules } from "./loadMarkdownRules";

function ideWithFiles(files: Record<string, string>) {
  return {
    getWorkspaceDirs: async () => ["file:///repo"],
    fileExists: async (uri: string) => uri in files,
    readFile: async (uri: string) => files[uri],
  } as any;
}

describe("loadMarkdownRules root files", () => {
  it("uses CLAUDE.md when there is no AGENTS.md", async () => {
    const { rules } = await loadMarkdownRules(
      ideWithFiles({ "file:///repo/CLAUDE.md": "Use tabs." }),
    );
    expect(rules.map((r) => r.sourceFile)).toEqual([
      "file:///repo/CLAUDE.md",
    ]);
    expect(rules[0].rule).toContain("Use tabs.");
  });

  it("loads only the first agent file found", async () => {
    const { rules } = await loadMarkdownRules(
      ideWithFiles({
        "file:///repo/AGENTS.md": "agents",
        "file:///repo/CLAUDE.md": "claude",
      }),
    );
    expect(rules.map((r) => r.sourceFile)).toEqual([
      "file:///repo/AGENTS.md",
    ]);
  });

  it("loads POLICY.md alongside the agent file", async () => {
    const { rules } = await loadMarkdownRules(
      ideWithFiles({
        "file:///repo/AGENTS.md": "agents",
        "file:///repo/POLICY.md": "Never push to main.",
      }),
    );
    expect(rules.map((r) => r.sourceFile)).toEqual([
      "file:///repo/AGENTS.md",
      "file:///repo/POLICY.md",
    ]);
    expect(rules[1].alwaysApply).toBe(true);
    expect(rules[1].rule).toContain("Never push to main.");
  });
});
