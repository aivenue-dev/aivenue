import * as fs from "fs";
import * as path from "path";
import * as YAML from "yaml";

import type { MessageContent, Session } from "../index.js";
import type { AgentTool } from "./agentToolServer.js";
import { stripImages } from "./messageContent.js";
import { getAivenueGlobalPath, getSessionsFolderPath } from "./paths.js";
import { localPathOrUriToPath } from "./pathToUri.js";

/**
 * Memory shared by the CLI and the IDE extensions: short markdown notes in
 * ~/.aivenue/memory (global) and <workspace>/.aivenue/memory (project), and a
 * keyword search over the chat sessions all of them save in ~/.aivenue/sessions.
 */

export type MemoryScope = "global" | "project";

export interface Memory {
  name: string;
  description: string;
  content: string;
  scope: MemoryScope;
  filepath: string;
}

export interface MemoryInput {
  name: string;
  description: string;
  content: string;
  scope: MemoryScope;
}

const MEMORY_FOLDER = "memory";

/** Past this many characters, the prompt lists the remaining memories by name only */
export const MAX_MEMORY_PROMPT_CHARS = 8000;

export function getMemoryFolder(
  scope: MemoryScope,
  workspaceDir?: string,
): string | undefined {
  if (scope === "global") {
    return path.join(getAivenueGlobalPath(), MEMORY_FOLDER);
  }
  return workspaceDir
    ? path.join(localPathOrUriToPath(workspaceDir), ".aivenue", MEMORY_FOLDER)
    : undefined;
}

function toFileName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${slug || "memory"}.md`;
}

function sameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function parseMemoryFile(
  filepath: string,
  scope: MemoryScope,
): Memory | undefined {
  let text: string;
  try {
    text = fs.readFileSync(filepath, "utf8");
  } catch {
    return undefined;
  }

  let meta: Record<string, unknown> = {};
  let body = text;
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (frontmatter) {
    try {
      meta = YAML.parse(frontmatter[1]) ?? {};
    } catch {
      meta = {};
    }
    body = frontmatter[2];
  }

  return {
    name:
      typeof meta.name === "string" && meta.name.trim()
        ? meta.name.trim()
        : path.basename(filepath, ".md"),
    description:
      typeof meta.description === "string" ? meta.description.trim() : "",
    content: body.trim(),
    scope,
    filepath,
  };
}

/** Project memories first, then global ones */
export function listMemories(workspaceDir?: string): Memory[] {
  const memories: Memory[] = [];
  for (const scope of ["project", "global"] as const) {
    const folder = getMemoryFolder(scope, workspaceDir);
    if (!folder || !fs.existsSync(folder)) {
      continue;
    }
    for (const file of fs.readdirSync(folder).sort()) {
      if (!file.endsWith(".md")) {
        continue;
      }
      const memory = parseMemoryFile(path.join(folder, file), scope);
      if (memory) {
        memories.push(memory);
      }
    }
  }
  return memories;
}

export function findMemory(
  name: string,
  workspaceDir?: string,
): Memory | undefined {
  return listMemories(workspaceDir).find((memory) =>
    sameName(memory.name, name),
  );
}

/** Saves a memory, replacing the one with the same name in that scope */
export function saveMemory(input: MemoryInput, workspaceDir?: string): Memory {
  const name = input.name.trim();
  if (!name) {
    throw new Error("A memory needs a name");
  }
  const folder = getMemoryFolder(input.scope, workspaceDir);
  if (!folder) {
    throw new Error("Project memories need an open workspace folder");
  }
  fs.mkdirSync(folder, { recursive: true });

  const existing = listMemories(workspaceDir).find(
    (memory) => memory.scope === input.scope && sameName(memory.name, name),
  );
  let filepath = existing?.filepath;
  if (!filepath) {
    const fileName = toFileName(name);
    filepath = path.join(folder, fileName);
    for (let i = 2; fs.existsSync(filepath); i++) {
      filepath = path.join(folder, fileName.replace(/\.md$/, `-${i}.md`));
    }
  }

  const description = input.description.trim();
  const content = input.content.trim();
  fs.writeFileSync(
    filepath,
    `---\n${YAML.stringify({ name, description })}---\n\n${content}\n`,
    "utf8",
  );
  return { name, description, content, scope: input.scope, filepath };
}

/** Deletes the memory with this name, from the given scope if one is given */
export function deleteMemory(
  name: string,
  workspaceDir?: string,
  scope?: MemoryScope,
): Memory | undefined {
  const memory = listMemories(workspaceDir).find(
    (candidate) =>
      sameName(candidate.name, name) && (!scope || candidate.scope === scope),
  );
  if (memory) {
    fs.unlinkSync(memory.filepath);
  }
  return memory;
}

function formatMemory(memory: Memory): string {
  return [
    `## ${memory.name} (${memory.scope})`,
    memory.description,
    memory.content,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Instructions plus the saved memories, for the system prompt */
export function buildMemoryPrompt(memories: Memory[]): string {
  const lines = [
    "# Memory",
    "You have a memory that lasts across conversations, shared by Aivenue's CLI and its VS Code and JetBrains extensions.",
    "- When you have the memory tool, save a memory when the user states a preference, corrects how you work, or shares a lasting fact about themselves or their project that the code doesn't record. Use the project scope for facts about this project and the global scope for everything else.",
    "- Update the memory with the same name instead of adding a duplicate, and delete memories that turn out to be wrong.",
    "- Don't save secrets, details of the current task, or anything the code or git history already records.",
    "- After saving or deleting a memory, say so in one short line.",
    "- To recall an earlier conversation, use the search_past_chats tool.",
    "",
  ];
  if (memories.length === 0) {
    lines.push("No memories saved yet.");
    return lines.join("\n");
  }

  lines.push("Saved memories:", "");
  let length = lines.join("\n").length;
  const listedOnly: Memory[] = [];
  for (const memory of memories) {
    const text = formatMemory(memory);
    if (listedOnly.length || length + text.length > MAX_MEMORY_PROMPT_CHARS) {
      listedOnly.push(memory);
      continue;
    }
    lines.push(text, "");
    length += text.length + 2;
  }
  if (listedOnly.length) {
    lines.push(
      "More memories (read one in full with the memory tool's read action):",
      ...listedOnly.map(
        (memory) =>
          `- ${memory.name} (${memory.scope})${memory.description ? `: ${memory.description}` : ""}`,
      ),
    );
  }
  return lines.join("\n").trimEnd();
}

export interface PastChatMatch {
  sessionId: string;
  title: string;
  workspaceDirectory: string;
  date: Date;
  snippets: string[];
}

const SNIPPET_RADIUS = 160;
const SNIPPETS_PER_CHAT = 3;

function searchTerms(query: string): string[] {
  return [
    ...new Set(
      query
        .toLowerCase()
        .split(/[^\p{L}\p{N}_]+/u)
        .filter((term) => term.length >= 2),
    ),
  ];
}

function snippetAround(text: string, terms: string[]): string {
  const lower = text.toLowerCase();
  const first = Math.min(
    ...terms.map((term) => lower.indexOf(term)).filter((index) => index >= 0),
  );
  const start = Math.max(0, first - SNIPPET_RADIUS);
  const end = Math.min(text.length, first + SNIPPET_RADIUS);
  const snippet = text.slice(start, end).replace(/\s+/g, " ").trim();
  return `${start > 0 ? "…" : ""}${snippet}${end < text.length ? "…" : ""}`;
}

function messageText(content: MessageContent | undefined): string {
  if (!content) {
    return "";
  }
  return stripImages(content);
}

/**
 * Keyword search over saved chats. Ranks chats by how many of the query's
 * words they contain, then by how often, then by how recent they are.
 */
export function searchPastChats(
  query: string,
  options: { limit?: number; excludeSessionId?: string } = {},
): PastChatMatch[] {
  const terms = searchTerms(query);
  if (terms.length === 0) {
    return [];
  }
  const folder = getSessionsFolderPath();
  const files = fs
    .readdirSync(folder)
    .filter((file) => file.endsWith(".json") && file !== "sessions.json")
    .map((file) => {
      const filepath = path.join(folder, file);
      return { filepath, mtime: fs.statSync(filepath).mtime };
    })
    .sort((a, b) => b.mtime.getTime() - a.mtime.getTime());

  const scored: { match: PastChatMatch; matchedTerms: number; hits: number }[] =
    [];
  for (const { filepath, mtime } of files) {
    let session: Session;
    try {
      session = JSON.parse(fs.readFileSync(filepath, "utf8"));
    } catch {
      continue;
    }
    if (
      !session?.sessionId ||
      session.sessionId === options.excludeSessionId ||
      !Array.isArray(session.history)
    ) {
      continue;
    }

    const matched = new Set<string>();
    const messages: { text: string; hits: number }[] = [];
    for (const term of terms) {
      if (session.title?.toLowerCase().includes(term)) {
        matched.add(term);
      }
    }
    for (const item of session.history) {
      const { role } = item.message;
      if (role !== "user" && role !== "assistant") {
        continue;
      }
      const text = messageText(item.message.content);
      const lower = text.toLowerCase();
      const found = terms.filter((term) => lower.includes(term));
      if (found.length) {
        found.forEach((term) => matched.add(term));
        messages.push({
          text: `${role === "user" ? "User" : "Assistant"}: ${snippetAround(text, found)}`,
          hits: found.length,
        });
      }
    }
    if (matched.size === 0) {
      continue;
    }

    scored.push({
      match: {
        sessionId: session.sessionId,
        title: session.title,
        workspaceDirectory: session.workspaceDirectory,
        date: mtime,
        snippets: [...messages]
          .sort((a, b) => b.hits - a.hits)
          .slice(0, SNIPPETS_PER_CHAT)
          .map((message) => message.text),
      },
      matchedTerms: matched.size,
      hits: messages.reduce((sum, message) => sum + message.hits, 0),
    });
  }

  return scored
    .sort(
      (a, b) =>
        b.matchedTerms - a.matchedTerms ||
        b.hits - a.hits ||
        b.match.date.getTime() - a.match.date.getTime(),
    )
    .slice(0, options.limit ?? 5)
    .map(({ match }) => match);
}

export function formatPastChats(
  query: string,
  matches: PastChatMatch[],
): string {
  if (matches.length === 0) {
    return `No earlier chats mention "${query}".`;
  }
  return matches
    .map((match) =>
      [
        `## ${match.title || "Untitled chat"} (${match.date.toISOString().slice(0, 10)})`,
        match.workspaceDirectory
          ? `Workspace: ${localPathOrUriToPath(match.workspaceDirectory)}`
          : "",
        ...match.snippets,
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n\n");
}

export const MEMORY_TOOL_DESCRIPTION =
  "Saves, deletes or reads a memory that lasts across conversations and is shared by Aivenue's CLI and IDE extensions. Save the user's preferences, corrections and lasting facts about them or their project. Saving a memory with an existing name replaces it.";

export const MEMORY_TOOL_PARAMETERS = {
  type: "object" as const,
  required: ["action", "name"],
  properties: {
    action: {
      type: "string",
      enum: ["save", "delete", "read"],
      description: "What to do with the memory",
    },
    name: {
      type: "string",
      description: "Short name of the memory, e.g. 'Prefers pnpm'",
    },
    description: {
      type: "string",
      description: "For save: one line on what the memory is about",
    },
    content: {
      type: "string",
      description: "For save: the memory itself",
    },
    scope: {
      type: "string",
      enum: ["global", "project"],
      description:
        "For save: 'project' for facts about this project, 'global' for everything else (default)",
    },
  },
};

export const SEARCH_PAST_CHATS_DESCRIPTION =
  "Searches the user's earlier conversations from Aivenue's CLI and IDE extensions by keywords, returning matching chats with quotes. Use it when the user refers to something discussed before.";

export const SEARCH_PAST_CHATS_PARAMETERS = {
  type: "object" as const,
  required: ["query"],
  properties: {
    query: {
      type: "string",
      description: "Keywords to look for, e.g. 'cloudflare deploy'",
    },
  },
};

export interface MemoryActionResult {
  text: string;
  /** The memory file saved or read */
  filepath?: string;
  /** Whether the saved memories changed */
  changed: boolean;
}

function stringArg(args: Record<string, unknown>, name: string): string {
  const value = args[name];
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`The memory tool needs "${name}"`);
  }
  return value;
}

/** Runs one call of the memory tool */
export function runMemoryAction(
  args: Record<string, unknown>,
  workspaceDir?: string,
): MemoryActionResult {
  const action = stringArg(args, "action");
  const name = stringArg(args, "name");

  switch (action) {
    case "save": {
      const scope: MemoryScope =
        args.scope === "project" ? "project" : "global";
      const memory = saveMemory(
        {
          name,
          description:
            typeof args.description === "string" ? args.description : "",
          content: stringArg(args, "content"),
          scope,
        },
        workspaceDir,
      );
      return {
        text: `Saved the ${scope} memory "${memory.name}".`,
        filepath: memory.filepath,
        changed: true,
      };
    }
    case "delete": {
      const memory = deleteMemory(name, workspaceDir);
      return memory
        ? {
            text: `Deleted the ${memory.scope} memory "${memory.name}".`,
            changed: true,
          }
        : { text: `No memory is named "${name}".`, changed: false };
    }
    case "read": {
      const memory = findMemory(name, workspaceDir);
      return memory
        ? {
            text: `${memory.description}\n\n${memory.content}`.trim(),
            filepath: memory.filepath,
            changed: false,
          }
        : { text: `No memory is named "${name}".`, changed: false };
    }
    default:
      throw new Error(`Unknown memory action "${action}"`);
  }
}

/** The memory and past-chat tools, for installed agents */
export function memoryAgentTools(
  workspaceDir: string | undefined,
  onChange?: () => void,
): AgentTool[] {
  return [
    {
      name: "memory",
      description: MEMORY_TOOL_DESCRIPTION,
      inputSchema: MEMORY_TOOL_PARAMETERS,
      readOnly: false,
      run: async (args) => {
        const result = runMemoryAction(args, workspaceDir);
        if (result.changed) {
          onChange?.();
        }
        return result.text;
      },
    },
    {
      name: "search_past_chats",
      description: SEARCH_PAST_CHATS_DESCRIPTION,
      inputSchema: SEARCH_PAST_CHATS_PARAMETERS,
      readOnly: true,
      run: async (args) => {
        const query = stringArg(args, "query");
        return formatPastChats(query, searchPastChats(query));
      },
    },
  ];
}
