import type { WebSearchMode } from "../../webSearch.js";

/**
 * External agents are coding agents the user installed and signed in to
 * themselves (Claude Code, Codex, Grok Build, Antigravity, Mistral Vibe). Aivenue runs the
 * unmodified CLI as a subprocess, so it never sees or stores the user's
 * credentials: the agent uses its own login, tools and permissions.
 */

export const EXTERNAL_AGENT_PROVIDERS = [
  "claude-code",
  "codex",
  "grok-build",
  "antigravity",
  "mistral-vibe",
] as const;

export type ExternalAgentProvider = (typeof EXTERNAL_AGENT_PROVIDERS)[number];

export function isExternalAgentProvider(
  provider: string,
): provider is ExternalAgentProvider {
  return (EXTERNAL_AGENT_PROVIDERS as readonly string[]).includes(provider);
}

/**
 * How much the agent may do without asking. Headless runs cannot show the
 * agent's own approval prompts, so this is decided up front.
 * - read-only: read files and answer, no changes
 * - edit: change files in the workspace, no unrestricted commands
 * - full: everything, without approval
 */
export const EXTERNAL_AGENT_APPROVALS = ["read-only", "edit", "full"] as const;
export type ExternalAgentApproval = (typeof EXTERNAL_AGENT_APPROVALS)[number];

export type AgentEvent =
  | { type: "text"; text: string }
  | { type: "reasoning"; text: string }
  | { type: "tool"; summary: string }
  | { type: "session"; id: string }
  | { type: "error"; message: string }
  /** The run is over even if the process keeps running */
  | { type: "end" };

export interface AgentRunOptions {
  prompt: string;
  cwd: string;
  approval: ExternalAgentApproval;
  /** Undefined uses the agent's own default model */
  model?: string;
  /** Resume this agent session instead of starting a new one */
  sessionId?: string;
  /** Turn the agent's own web search on or off; undefined keeps its default */
  webSearch?: WebSearchMode;
  /**
   * Aivenue's tools (memory, and search_web with the user's search service),
   * served as an MCP server for this run
   */
  toolServer?: AgentToolServer;
  /**
   * For agents that can use an API key instead of their own sign-in (see
   * apiKeyEnv); passed in the agent's environment, never as an argument
   */
  apiKey?: string;
  /** The session a new run starts, for agents that let Aivenue choose it */
  newSessionId?: string;
}

export interface AgentToolServer {
  url: string;
  /** The names of the tools it serves */
  tools: string[];
}

export interface ExternalAgentDefinition {
  displayName: string;
  /** Can be given an MCP server for a single run (see toolServer) */
  supportsToolServer?: boolean;
  /** The environment variable the agent reads an API key from */
  apiKeyEnv?: string;
  /**
   * The agent doesn't report its session ID, so Aivenue picks one for each
   * new run (newSessionId) and resumes it later
   */
  choosesSessionId?: boolean;
  command: string;
  installUrl: string;
  args(options: AgentRunOptions): string[];
  /** Written to the agent's stdin, which is then closed */
  stdin(options: AgentRunOptions): string;
  /** Returns a parser for one run: one parsed JSON output line in, events out */
  createParser(): (line: any) => AgentEvent[];
}
