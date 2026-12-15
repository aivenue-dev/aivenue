import type { WebSearchMode } from "../../webSearch.js";

/**
 * External agents are coding agents the user installed and signed in to
 * themselves (Claude Code, Codex, Grok Build, Antigravity, Mistral Vibe,
 * OpenCode, Pi, Muse Code). Aivenue runs the
 * unmodified CLI as a subprocess, so it never sees or stores the user's
 * credentials: the agent uses its own login, tools and permissions.
 */

export const EXTERNAL_AGENT_PROVIDERS = [
  "claude-code",
  "codex",
  "grok-build",
  "antigravity",
  "mistral-vibe",
  "opencode",
  "pi",
  "muse-code",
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

/**
 * Starts the text of each tool call line in an agent's reply (an invisible
 * word joiner), so the GUI can show those lines as tool activity
 */
export const TOOL_LINE_MARKER = "\u2060";

/** One of the agent's usage windows, as its own account reports it */
export interface AgentUsageLimit {
  /** "5-hour", "Weekly", … */
  window: string;
  usedPercent?: number;
  /** Epoch milliseconds */
  resetsAt?: number;
  /** The window is used up: runs fail until it resets */
  reached: boolean;
}

/** Tokens (and money, when the agent prices them) one run used */
export interface AgentSpend {
  /** Everything the model read, cached input included */
  inputTokens: number;
  /** Everything it wrote, reasoning included */
  outputTokens: number;
  cachedTokens?: number;
  reasoningTokens?: number;
  /** US dollars, as the agent itself computed it */
  costUsd?: number;
}

export type AgentEvent =
  | { type: "text"; text: string }
  | { type: "reasoning"; text: string }
  | { type: "tool"; summary: string }
  | { type: "session"; id: string }
  | { type: "usage"; limits: AgentUsageLimit[] }
  /**
   * What a model call used, added to the run's total; with total, the whole
   * run's spend so far instead
   */
  | { type: "spend"; spend: AgentSpend; total?: boolean }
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
  /**
   * For agents with promptFile: a temporary file holding the prompt, written
   * by the runner
   */
  promptFile?: string;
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
  command: string;
  installUrl: string;
  args(options: AgentRunOptions): string[];
  /**
   * Takes the prompt from a file (see AgentRunOptions.promptFile) instead of
   * stdin: a Windows .cmd shim can't pass a multi-line argument
   */
  promptFile?: boolean;
  /** Written to the agent's stdin, which is then closed */
  stdin(options: AgentRunOptions): string;
  /** Returns a parser for one run: one parsed JSON output line in, events out */
  createParser(): (line: any) => AgentEvent[];
  /**
   * For agents that keep their usage on disk: the latest usage, of the given
   * session or else of the most recent one
   */
  readUsage?(sessionId?: string): Promise<AgentUsageLimit[] | undefined>;
  /**
   * For agents that only keep token counts on disk: a session's total so far
   * (the run's spend is the difference across it)
   */
  readSessionSpend?(sessionId: string): Promise<AgentSpend | undefined>;
}
