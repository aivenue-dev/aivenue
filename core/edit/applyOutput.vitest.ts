import { describe, expect, it } from "vitest";

import { DiffLine, ILLM } from "..";

import { streamDiffLines } from "./streamDiffLines";

function fakeApplyModel(response: string): ILLM {
  return {
    model: "claude-test",
    promptTemplates: {},
    renderPromptTemplate: () => [{ role: "user", content: "apply" }],
    async *streamChat() {
      yield { role: "assistant", content: response };
    },
  } as unknown as ILLM;
}

async function applyWith(original: string, newCode: string, response: string) {
  const diff: DiffLine[] = [];
  for await (const line of streamDiffLines(
    {
      type: "apply",
      prefix: "",
      highlighted: original,
      suffix: "",
      input: "",
      language: undefined,
      newCode,
      includeRulesInSystemMessage: false,
      modelTitle: "test",
    },
    fakeApplyModel(response),
    new AbortController(),
    undefined,
    undefined,
  )) {
    diff.push(line);
  }
  return diff
    .filter((line) => line.type !== "old")
    .map((line) => line.line)
    .join("\n");
}

const README = [
  "# Tool",
  "",
  "Install it:",
  "",
  "```bash",
  "npm install tool",
  "```",
  "",
  "## Usage",
  "",
  "Run `tool`.",
].join("\n");

describe("apply output", () => {
  it("keeps code fences inside a Markdown file", async () => {
    const updated = README.replace("Run `tool`.", "Run `tool --help`.");
    const result = await applyWith(
      README,
      "Run `tool --help`.",
      `${updated}\n\`\`\`\n`,
    );
    expect(result).toBe(updated);
  });

  it("removes an opening wrapper fence and text after the closing one", async () => {
    const original = "const a = 1;\nconst b = 2;";
    const result = await applyWith(
      original,
      "const b = 3;",
      "```ts\nconst a = 1;\nconst b = 3;\n```\nI changed b.",
    );
    expect(result).toBe("const a = 1;\nconst b = 3;");
  });

  it("refuses a result that still contains '... existing code ...'", async () => {
    const original = "function a() {}\nfunction b() {}";
    await expect(
      applyWith(
        original,
        "// ... existing code ...\nfunction c() {}",
        "// ... existing code ...\nfunction c() {}\n```",
      ),
    ).rejects.toThrow(/placeholder/);
  });

  it("refuses to turn a one-line snippet into the whole file", async () => {
    const original = Array.from(
      { length: 20 },
      (_, i) => `line${i} = ${i}`,
    ).join("\n");
    await expect(
      applyWith(original, "line5 = 50", "line5 = 50\n```"),
    ).rejects.toThrow(/delete 20 of 20 lines/);
  });

  it("applies a one-line snippet the model merged into the file", async () => {
    const original = Array.from(
      { length: 20 },
      (_, i) => `line${i} = ${i}`,
    ).join("\n");
    const merged = original.replace("line5 = 5", "line5 = 50");
    const result = await applyWith(original, "line5 = 50", `${merged}\n\`\`\``);
    expect(result).toBe(merged);
  });
});
