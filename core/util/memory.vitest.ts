import * as fs from "fs";
import * as os from "os";
import * as path from "path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  buildMemoryPrompt,
  deleteMemory,
  findMemory,
  formatPastChats,
  getMemoryFolder,
  listMemories,
  MAX_MEMORY_PROMPT_CHARS,
  runMemoryAction,
  saveMemory,
  searchPastChats,
} from "./memory";
import { getSessionsFolderPath } from "./paths";

let workspace: string;
const sessionFiles: string[] = [];

function writeSession(
  sessionId: string,
  title: string,
  messages: [string, string][],
) {
  const filepath = path.join(getSessionsFolderPath(), `${sessionId}.json`);
  fs.writeFileSync(
    filepath,
    JSON.stringify({
      sessionId,
      title,
      workspaceDirectory: "file:///work/app",
      history: messages.map(([role, content]) => ({
        message: { role, content },
        contextItems: [],
      })),
    }),
  );
  sessionFiles.push(filepath);
}

beforeEach(() => {
  workspace = fs.mkdtempSync(path.join(os.tmpdir(), "aivenue-memory-"));
  fs.rmSync(getMemoryFolder("global")!, { recursive: true, force: true });
});

afterEach(() => {
  fs.rmSync(workspace, { recursive: true, force: true });
  fs.rmSync(getMemoryFolder("global")!, { recursive: true, force: true });
  sessionFiles.splice(0).forEach((file) => fs.rmSync(file, { force: true }));
});

describe("memories", () => {
  it("saves, lists, updates and deletes memories in both scopes", () => {
    saveMemory(
      {
        name: "Prefers pnpm",
        description: "Package manager",
        content: "Use pnpm, never npm.",
        scope: "global",
      },
      workspace,
    );
    saveMemory(
      {
        name: "Deploy target",
        description: "Where the app runs",
        content: "Cloudflare Workers",
        scope: "project",
      },
      workspace,
    );

    expect(listMemories(workspace).map((m) => [m.name, m.scope])).toEqual([
      ["Deploy target", "project"],
      ["Prefers pnpm", "global"],
    ]);
    expect(
      fs.existsSync(
        path.join(workspace, ".aivenue", "memory", "deploy-target.md"),
      ),
    ).toBe(true);

    // Same name (any case) replaces the memory instead of adding one
    saveMemory(
      {
        name: "prefers PNPM",
        description: "Package manager",
        content: "Use pnpm workspaces.",
        scope: "global",
      },
      workspace,
    );
    const memories = listMemories(workspace);
    expect(memories).toHaveLength(2);
    expect(findMemory("Prefers pnpm", workspace)?.content).toBe(
      "Use pnpm workspaces.",
    );

    expect(deleteMemory("deploy target", workspace)?.scope).toBe("project");
    expect(listMemories(workspace).map((m) => m.name)).toEqual([
      "prefers PNPM",
    ]);
    expect(deleteMemory("missing", workspace)).toBeUndefined();
  });

  it("reads hand-written files without frontmatter", () => {
    const folder = getMemoryFolder("global")!;
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, "tabs.md"), "Indent with tabs.\n");

    expect(listMemories()).toMatchObject([
      { name: "tabs", description: "", content: "Indent with tabs." },
    ]);
  });

  it("needs a workspace for project memories", () => {
    expect(() =>
      saveMemory({
        name: "x",
        description: "",
        content: "y",
        scope: "project",
      }),
    ).toThrow(/workspace/);
  });

  it("puts memories in the prompt and lists the overflow by name", () => {
    expect(buildMemoryPrompt([])).toContain("No memories saved yet.");

    const big = (name: string) => ({
      name,
      description: `About ${name}`,
      content: "x".repeat(MAX_MEMORY_PROMPT_CHARS / 2),
      scope: "global" as const,
      filepath: "",
    });
    const prompt = buildMemoryPrompt([big("one"), big("two"), big("three")]);
    expect(prompt).toContain("## one (global)");
    expect(prompt).not.toContain("## three (global)");
    expect(prompt).toContain("- three (global): About three");
  });
});

describe("runMemoryAction", () => {
  it("saves, reads and deletes, and says what changed", () => {
    const saved = runMemoryAction(
      {
        action: "save",
        name: "Deploy target",
        description: "Where the app deploys",
        content: "Cloudflare Workers",
        scope: "project",
      },
      workspace,
    );
    expect(saved.changed).toBe(true);
    expect(saved.text).toBe('Saved the project memory "Deploy target".');

    const read = runMemoryAction(
      { action: "read", name: "deploy target" },
      workspace,
    );
    expect(read.changed).toBe(false);
    expect(read.text).toContain("Cloudflare Workers");

    expect(
      runMemoryAction({ action: "delete", name: "Deploy target" }, workspace)
        .changed,
    ).toBe(true);
    expect(
      runMemoryAction({ action: "delete", name: "Deploy target" }, workspace),
    ).toEqual({ text: 'No memory is named "Deploy target".', changed: false });
  });

  it("rejects missing arguments and unknown actions", () => {
    expect(() => runMemoryAction({ action: "save", name: "x" })).toThrow(
      'The memory tool needs "content"',
    );
    expect(() => runMemoryAction({ action: "forget", name: "x" })).toThrow(
      'Unknown memory action "forget"',
    );
  });
});

describe("searchPastChats", () => {
  it("ranks chats by matched words and quotes the matching messages", () => {
    writeSession("mem-a", "Cloudflare deploy", [
      ["user", "How do I deploy the worker to Cloudflare?"],
      ["assistant", "Run wrangler deploy from the project root."],
    ]);
    writeSession("mem-b", "Lunch", [["user", "Where should I deploy lunch?"]]);
    writeSession("mem-c", "Unrelated", [["user", "Fix the CSS grid"]]);

    const matches = searchPastChats("cloudflare deploy");
    expect(matches.map((m) => m.sessionId)).toEqual(["mem-a", "mem-b"]);
    expect(matches[0].snippets[0]).toContain("Cloudflare");

    const text = formatPastChats("cloudflare deploy", matches);
    expect(text).toContain("## Cloudflare deploy");
    expect(text).toContain("User: How do I deploy the worker to Cloudflare?");
  });

  it("skips the current chat and handles no matches", () => {
    writeSession("mem-d", "Rust", [["user", "borrow checker question"]]);

    expect(
      searchPastChats("borrow checker", { excludeSessionId: "mem-d" }),
    ).toEqual([]);
    expect(searchPastChats("?!")).toEqual([]);
    expect(formatPastChats("zebra", [])).toBe(
      'No earlier chats mention "zebra".',
    );
  });
});
