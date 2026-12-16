import { parseMarkdownRule } from "@aivenue/config-yaml";

/**
 * Where coding agents keep skills and sub-agents, so Aivenue can use the ones
 * already installed for Claude Code, Codex, OpenCode, Mistral Vibe, Pi and
 * Cursor. Paths are relative to a workspace folder or to the home folder.
 * Earlier folders win when two hold a skill or agent with the same name, so
 * Aivenue's own come first (its global folder is added by the loaders, since
 * it can move).
 */
export interface AgentFolder {
  path: string;
  /** The agent that uses this folder, shown next to what's found there */
  source: string;
}

export const WORKSPACE_SKILL_FOLDERS: AgentFolder[] = [
  { path: ".aivenue/skills", source: "Aivenue" },
  { path: ".claude/skills", source: "Claude Code" },
  { path: ".agents/skills", source: "Agent Skills" },
  { path: ".codex/skills", source: "Codex" },
  { path: ".opencode/skills", source: "OpenCode" },
  { path: ".vibe/skills", source: "Mistral Vibe" },
  { path: ".pi/skills", source: "Pi" },
  { path: ".cursor/skills", source: "Cursor" },
];

export const HOME_SKILL_FOLDERS: AgentFolder[] = [
  { path: ".claude/skills", source: "Claude Code" },
  { path: ".agents/skills", source: "Agent Skills" },
  { path: ".codex/skills", source: "Codex" },
  { path: ".config/opencode/skills", source: "OpenCode" },
  { path: ".vibe/skills", source: "Mistral Vibe" },
  { path: ".pi/agent/skills", source: "Pi" },
  { path: ".cursor/skills", source: "Cursor" },
];

export const WORKSPACE_AGENT_FOLDERS: AgentFolder[] = [
  { path: ".aivenue/subagents", source: "Aivenue" },
  { path: ".claude/agents", source: "Claude Code" },
  { path: ".opencode/agents", source: "OpenCode" },
  { path: ".opencode/agent", source: "OpenCode" },
  { path: ".cursor/agents", source: "Cursor" },
];

export const HOME_AGENT_FOLDERS: AgentFolder[] = [
  { path: ".claude/agents", source: "Claude Code" },
  { path: ".config/opencode/agents", source: "OpenCode" },
  { path: ".config/opencode/agent", source: "OpenCode" },
  { path: ".cursor/agents", source: "Cursor" },
];

/** How deep to look for SKILL.md below a skills folder */
export const MAX_SKILL_DEPTH = 4;

/** Whether a path below a skills folder is worth looking into */
export function isSkillPathSearched(relativePath: string): boolean {
  const parts = relativePath.split(/[\\/]/).filter(Boolean);
  // Hidden folders hold agents' own built-in skills (Codex's .system) and
  // node_modules holds packages' copies
  return (
    parts.length <= MAX_SKILL_DEPTH &&
    !parts.some((part) => part.startsWith(".") || part === "node_modules")
  );
}

/** A sub-agent: a markdown file with a description and a prompt */
export interface SubagentDefinition {
  name: string;
  description: string;
  prompt: string;
  /** Where the file is */
  path: string;
  source: string;
}

/**
 * Reads a sub-agent file in the format Claude Code, OpenCode and Cursor
 * share: frontmatter with a description (and a name, or the file name is
 * used), then the prompt. Returns undefined for files that aren't sub-agents,
 * such as OpenCode agents meant only as the main agent.
 */
export function parseSubagentFile(
  content: string,
  path: string,
  source: string,
): SubagentDefinition | undefined {
  const { frontmatter, markdown } = parseMarkdownRule(content) as {
    frontmatter: Record<string, unknown>;
    markdown: string;
  };
  const description =
    typeof frontmatter.description === "string"
      ? frontmatter.description.trim()
      : "";
  const prompt = markdown.trim();
  if (!description || !prompt || frontmatter.mode === "primary") {
    return undefined;
  }
  if (frontmatter.disable === true) {
    return undefined;
  }
  const fileName = path.replace(/\\/g, "/").split("/").pop() ?? "";
  const name =
    typeof frontmatter.name === "string" && frontmatter.name.trim()
      ? frontmatter.name.trim()
      : fileName.replace(/\.md$/i, "");
  return name ? { name, description, prompt, path, source } : undefined;
}

/** Keeps the first of each name, in folder order */
export function uniqueByName<T extends { name: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = item.name.toLowerCase();
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}
