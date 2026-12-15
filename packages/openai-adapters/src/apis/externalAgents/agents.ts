import type { WebSearchMode } from "../../webSearch.js";
import { readCodexUsage } from "./codexUsage.js";
import {
  anthropicStyleSpend,
  antigravitySpend,
  codexSpend,
  museSpend,
  openCodeSpend,
  piSpend,
  readVibeSessionSpend,
} from "./spend.js";
import { usageWindowName } from "./usage.js";
import type {
  AgentEvent,
  AgentRunOptions,
  AgentUsageLimit,
  AgentToolServer,
  ExternalAgentApproval,
  ExternalAgentDefinition,
  ExternalAgentProvider,
} from "./types.js";

/** One-line description of a tool call, e.g. "Read src/index.ts" */
export function summarizeToolCall(name: string, input?: unknown): string {
  let detail = "";
  if (typeof input === "string") {
    detail = input;
  } else if (input && typeof input === "object") {
    const fields = input as Record<string, unknown>;
    const preferred =
      fields.file_path ??
      fields.path ??
      fields.target_file ??
      fields.target_directory ??
      fields.command ??
      fields.pattern ??
      fields.query ??
      fields.url ??
      fields.description;
    detail =
      typeof preferred === "string"
        ? preferred
        : (Object.values(fields).find(
            (value): value is string => typeof value === "string",
          ) ?? "");
  }
  return `${name} ${detail}`.replace(/\s+/g, " ").trim();
}

/** The name Aivenue's tool server is given */
const TOOL_SERVER_NAME = "aivenue";
/** The tool the user's search service is served as */
const SEARCH_TOOL = "search_web";

const CLAUDE_PERMISSION_MODES: Record<ExternalAgentApproval, string> = {
  // In print mode the default mode allows read-only tools and denies the rest
  "read-only": "default",
  edit: "acceptEdits",
  full: "bypassPermissions",
};

// Print mode denies web and MCP tools unless allowed
function claudeToolArgs(
  webSearch: WebSearchMode | undefined,
  toolServer: AgentToolServer | undefined,
): string[] {
  const allowed = (toolServer?.tools ?? []).map(
    (tool) => `mcp__${TOOL_SERVER_NAME}__${tool}`,
  );
  const disallowed: string[] = [];
  if (webSearch === "off") {
    disallowed.push("WebSearch", "WebFetch");
  } else if (toolServer?.tools.includes(SEARCH_TOOL)) {
    allowed.push("WebFetch");
    disallowed.push("WebSearch");
  } else if (webSearch) {
    allowed.push("WebSearch", "WebFetch");
  }
  return [
    ...(toolServer
      ? [
          "--mcp-config",
          JSON.stringify({
            mcpServers: {
              [TOOL_SERVER_NAME]: { type: "http", url: toolServer.url },
            },
          }),
        ]
      : []),
    ...(allowed.length ? ["--allowedTools", allowed.join(",")] : []),
    ...(disallowed.length ? ["--disallowedTools", disallowed.join(",")] : []),
  ];
}

/** One usage window from Claude Code's `rate_limit_event` */
export function parseClaudeRateLimit(info: any): AgentUsageLimit | undefined {
  if (!info || typeof info !== "object") {
    return undefined;
  }
  return {
    window: usageWindowName(
      typeof info.rateLimitType === "string" ? info.rateLimitType : "usage",
    ),
    usedPercent:
      typeof info.utilization === "number" ? info.utilization * 100 : undefined,
    resetsAt:
      typeof info.resetsAt === "number" ? info.resetsAt * 1000 : undefined,
    reached: info.status === "rejected",
  };
}

const claudeCode: ExternalAgentDefinition = {
  displayName: "Claude Code",
  supportsToolServer: true,
  command: "claude",
  installUrl: "https://code.claude.com/docs/en/setup",
  args: ({ approval, model, sessionId, webSearch, toolServer }) => [
    "-p",
    "--output-format",
    "stream-json",
    "--verbose",
    "--include-partial-messages",
    "--permission-mode",
    CLAUDE_PERMISSION_MODES[approval],
    ...claudeToolArgs(webSearch, toolServer),
    ...(model ? ["--model", model] : []),
    ...(sessionId ? ["--resume", sessionId] : []),
  ],
  stdin: ({ prompt }) => prompt,
  createParser: () => (line) => {
    switch (line.type) {
      case "system":
        return line.subtype === "init" && line.session_id
          ? [{ type: "session", id: line.session_id }]
          : [];
      case "stream_event": {
        // Text arrives as deltas; the complete "assistant" message that
        // follows repeats it, so only tool calls are taken from that one
        const delta = line.event?.delta;
        if (line.event?.type !== "content_block_delta" || !delta) {
          return [];
        }
        if (delta.type === "text_delta") {
          return [{ type: "text", text: delta.text }];
        }
        if (delta.type === "thinking_delta" && delta.thinking) {
          return [{ type: "reasoning", text: delta.thinking }];
        }
        return [];
      }
      case "assistant":
        return (line.message?.content ?? [])
          .filter((block: any) => block.type === "tool_use")
          .map(
            (block: any): AgentEvent => ({
              type: "tool",
              summary: summarizeToolCall(block.name, block.input),
            }),
          );
      case "rate_limit_event": {
        const limit = parseClaudeRateLimit(line.rate_limit_info);
        return limit ? [{ type: "usage", limits: [limit] }] : [];
      }
      case "result": {
        // The result totals the whole run, priced by Claude Code
        const spend = anthropicStyleSpend(line.usage, line.total_cost_usd);
        const events: AgentEvent[] = spend
          ? [{ type: "spend", spend, total: true }]
          : [];
        if (line.is_error) {
          events.push({
            type: "error",
            message:
              typeof line.result === "string" && line.result
                ? line.result
                : `run ended with ${line.subtype}`,
          });
        }
        return events;
      }
      default:
        return [];
    }
  },
};

/** Codex runs commands through a shell, e.g. `pwsh -Command '…'`; show the command */
export function unwrapShellCommand(command: string): string {
  const match = command.match(
    /^(?:"[^"]*?|[^"\s]*?)(?:pwsh|powershell|bash|zsh|sh|cmd)(?:\.exe)?"?(?:\s+-NoProfile)?\s+(?:-Command|-lc|-c|\/c)\s+([\s\S]+)$/i,
  );
  if (!match) {
    return command;
  }
  const inner = match[1].trim();
  const quoted = inner.match(/^(['"])([\s\S]*)\1$/);
  return quoted ? quoted[2] : inner;
}

const CODEX_SANDBOXES: Record<ExternalAgentApproval, string[]> = {
  "read-only": ["-c", "sandbox_mode=read-only", "-c", "approval_policy=never"],
  edit: ["-c", "sandbox_mode=workspace-write", "-c", "approval_policy=never"],
  full: ["--dangerously-bypass-approvals-and-sandbox"],
};

const codex: ExternalAgentDefinition = {
  displayName: "Codex",
  supportsToolServer: true,
  command: "codex",
  installUrl: "https://developers.openai.com/codex/cli",
  args: ({ approval, model, sessionId, webSearch, toolServer }) => [
    "exec",
    ...(sessionId ? ["resume", sessionId] : []),
    "--json",
    "--skip-git-repo-check",
    ...CODEX_SANDBOXES[approval],
    ...(webSearch
      ? [
          "-c",
          `web_search="${webSearch === "off" || toolServer?.tools.includes(SEARCH_TOOL) ? "disabled" : "live"}"`,
        ]
      : []),
    ...(toolServer
      ? [
          "-c",
          `mcp_servers.${TOOL_SERVER_NAME}.url=${JSON.stringify(toolServer.url)}`,
          // Codex otherwise asks before tools that aren't read-only (memory),
          // which it can't with approval_policy=never; these are Aivenue's own
          "-c",
          `mcp_servers.${TOOL_SERVER_NAME}.default_tools_approval_mode="approve"`,
        ]
      : []),
    ...(model ? ["--model", model] : []),
    // Read the prompt from stdin
    "-",
  ],
  stdin: ({ prompt }) => prompt,
  readUsage: readCodexUsage,
  createParser: () => {
    let wroteMessage = false;
    return (line) => {
      const item = line.item;
      switch (line.type) {
        case "thread.started":
          return line.thread_id
            ? [{ type: "session", id: line.thread_id }]
            : [];
        case "item.started":
          return item?.type === "command_execution"
            ? [
                {
                  type: "tool",
                  summary: summarizeToolCall(
                    "Run",
                    unwrapShellCommand(item.command ?? ""),
                  ),
                },
              ]
            : [];
        case "item.completed":
          switch (item?.type) {
            case "agent_message": {
              // Codex sends whole messages, so separate consecutive ones
              const text = `${wroteMessage ? "\n\n" : ""}${item.text ?? ""}`;
              wroteMessage = true;
              return [{ type: "text", text }];
            }
            case "reasoning":
              return item.text ? [{ type: "reasoning", text: item.text }] : [];
            case "file_change":
              return (item.changes ?? []).map(
                (change: any): AgentEvent => ({
                  type: "tool",
                  summary: summarizeToolCall(
                    change.kind === "add"
                      ? "Create"
                      : change.kind === "delete"
                        ? "Delete"
                        : "Edit",
                    change.path,
                  ),
                }),
              );
            case "mcp_tool_call":
              return [
                {
                  type: "tool",
                  summary: summarizeToolCall(
                    `${item.server}.${item.tool}`,
                    item.arguments,
                  ),
                },
              ];
            case "web_search":
              return [
                {
                  type: "tool",
                  summary: summarizeToolCall("Search", item.query),
                },
              ];
            default:
              return [];
          }
        case "turn.completed": {
          const spend = codexSpend(line.usage);
          return spend ? [{ type: "spend", spend }] : [];
        }
        case "turn.failed":
          return [
            { type: "error", message: line.error?.message ?? "turn failed" },
          ];
        case "error":
          return [{ type: "error", message: line.message ?? "unknown error" }];
        default:
          return [];
      }
    };
  },
};

const grokBuild: ExternalAgentDefinition = {
  displayName: "Grok Build",
  command: "grok",
  installUrl: "https://docs.x.ai/build/overview",
  // With no one to approve, Grok Build rejects edits and commands in every
  // permission mode except --always-approve
  args: ({ prompt, cwd, approval, model, sessionId, webSearch }) => [
    "-p",
    prompt,
    "--output-format",
    "streaming-json",
    "--no-auto-update",
    "--cwd",
    cwd,
    ...(approval === "full" ? ["--always-approve"] : []),
    ...(webSearch === "off"
      ? ["--disallowed-tools", "web_search,web_fetch"]
      : []),
    ...(model ? ["--model", model] : []),
    ...(sessionId ? ["--resume", sessionId] : []),
  ],
  stdin: () => "",
  createParser: () => (line) => {
    switch (line.type) {
      case "text":
        return typeof line.data === "string"
          ? [{ type: "text", text: line.data }]
          : [];
      case "thought":
        return typeof line.data === "string"
          ? [{ type: "reasoning", text: line.data }]
          : [];
      case "tool_call":
        return [
          {
            type: "tool",
            summary: summarizeToolCall(
              line.toolName ?? line.title ?? "Tool",
              line.rawInput,
            ),
          },
        ];
      case "end": {
        const events: AgentEvent[] =
          typeof line.sessionId === "string"
            ? [{ type: "session", id: line.sessionId }]
            : [];
        const spend = anthropicStyleSpend(line.usage);
        if (spend) {
          events.push({ type: "spend", spend, total: true });
        }
        return events;
      }
      case "error": {
        const error = line.error ?? line.message ?? line.data;
        return [
          {
            type: "error",
            message:
              typeof error === "string"
                ? error
                : (error?.message ?? JSON.stringify(line)),
          },
        ];
      }
      default:
        return [];
    }
  },
};

// Print mode soft-denies actions that need approval; deny rules apply in
// every mode, including the auto mode print mode otherwise uses
const ANTIGRAVITY_APPROVAL_ARGS: Record<ExternalAgentApproval, string[]> = {
  "read-only": [
    "--settings",
    JSON.stringify({
      permissions: { deny: ["write_file(*)", "command(*)"] },
    }),
  ],
  edit: ["--mode", "accept-edits"],
  full: ["--dangerously-skip-permissions"],
};

const antigravity: ExternalAgentDefinition = {
  displayName: "Antigravity",
  command: "agy",
  installUrl: "https://antigravity.google/docs/cli",
  args: ({ approval, model, sessionId }) => [
    "--input-format",
    "stream-json",
    "--output-format",
    "stream-json",
    ...ANTIGRAVITY_APPROVAL_ARGS[approval],
    ...(model ? ["--model", model] : []),
    ...(sessionId ? ["--conversation", sessionId] : []),
  ],
  stdin: ({ prompt }) =>
    `${JSON.stringify({ event: "user", message: { content: prompt } })}\n`,
  createParser: () => {
    // Short answers can arrive as a single DONE step without earlier deltas
    const stepsWithDeltas = new Set<number>();
    return (line) => {
      switch (line.event) {
        case "init":
          return line.conversation_id
            ? [{ type: "session", id: line.conversation_id }]
            : [];
        case "step_update": {
          const step = line.step_update ?? {};
          if (step.step_type === "agent_response" && step.text_delta) {
            if (step.state === "ACTIVE") {
              stepsWithDeltas.add(step.step_index);
              return [{ type: "text", text: step.text_delta }];
            }
            if (!stepsWithDeltas.has(step.step_index)) {
              return [{ type: "text", text: step.text_delta }];
            }
          }
          if (step.step_type === "tool" && step.state === "DONE") {
            const tool = step.tool_info ?? {};
            return [
              {
                type: "tool",
                summary: summarizeToolCall(
                  tool.name ?? step.tool_name ?? "Tool",
                  tool.parameters,
                ),
              },
            ];
          }
          return [];
        }
        case "result": {
          const spend = antigravitySpend(line.result?.usage);
          const events: AgentEvent[] = spend
            ? [{ type: "spend", spend, total: true }]
            : [];
          if (line.result?.status === "ERROR") {
            events.push({
              type: "error",
              message: line.result.error ?? "run failed",
            });
          }
          // In stream-json input mode the process waits for more prompts
          events.push({ type: "end" });
          return events;
        }
        default:
          return [];
      }
    };
  },
};

const VIBE_APPROVAL_POLICIES: Record<ExternalAgentApproval, string> = {
  // In programmatic mode, tool calls that would need approval are denied
  "read-only": "ask",
  edit: "accept-edits",
  full: "auto-approve",
};

/**
 * Mistral Vibe's streaming output is one JSON entry per line: messages,
 * reasoning and effects (tool calls), each carrying the session ID
 */
function createVibeParser() {
  let sessionId: string | undefined;
  const seen = new Set<string>();
  return (line: any): AgentEvent[] => {
    const events: AgentEvent[] = [];
    if (typeof line.sessionId === "string" && line.sessionId !== sessionId) {
      sessionId = line.sessionId;
      events.push({ type: "session", id: line.sessionId });
    }
    // Only finished entries, each once
    if (
      (line.generationStatus && line.generationStatus !== "completed") ||
      (typeof line.id === "string" && seen.has(line.id))
    ) {
      return events;
    }
    if (typeof line.id === "string") {
      seen.add(line.id);
    }

    switch (line.type) {
      case "message":
        if (line.role === "assistant") {
          for (const part of Array.isArray(line.content) ? line.content : []) {
            if (part?.type === "text" && typeof part.text === "string") {
              events.push({ type: "text", text: part.text });
            }
          }
        }
        break;
      case "reasoning":
        if (typeof line.text === "string" && line.text) {
          events.push({ type: "reasoning", text: line.text });
        }
        break;
      case "effect": {
        const display = line.detail?.display;
        const summary =
          display?.settledVerb && display?.settledMessage
            ? `${display.settledVerb} ${display.settledMessage}`
            : (display?.summary ??
              summarizeToolCall(
                line.detail?.toolName ?? line.title ?? "Tool",
                line.detail?.input,
              ));
        events.push({
          type: "tool",
          summary:
            line.state?.decision === "skip" ? `${summary} (denied)` : summary,
        });
        break;
      }
    }
    return events;
  };
}

const mistralVibe: ExternalAgentDefinition = {
  displayName: "Mistral Vibe",
  command: "vibe",
  installUrl: "https://docs.mistral.ai/mistral-vibe/terminal/quickstart",
  apiKeyEnv: "MISTRAL_API_KEY",
  args: ({ cwd, approval, model, sessionId, webSearch }) => [
    // -p with no text reads the prompt from stdin
    "-p",
    "--output",
    "streaming",
    "--workdir",
    cwd,
    "--approval-policy",
    VIBE_APPROVAL_POLICIES[approval],
    // Its own tools and, if set up, its web connector
    ...(webSearch === "off"
      ? [
          "--disabled-tools",
          "web_search",
          "--disabled-tools",
          "web_fetch",
          "--disabled-tools",
          "connector_web_search*",
        ]
      : []),
    // Vibe picks the model of a session when it starts
    ...(model && !sessionId ? ["--model", model] : []),
    ...(sessionId ? ["--resume", sessionId] : []),
  ],
  stdin: ({ prompt }) => prompt,
  createParser: createVibeParser,
  readSessionSpend: readVibeSessionSpend,
};

const OPENCODE_APPROVAL_ARGS: Record<ExternalAgentApproval, string[]> = {
  // The plan agent can't edit files or run changing commands
  "read-only": ["--agent", "plan"],
  // The build agent, with OpenCode's own permission rules
  edit: [],
  full: ["--auto"],
};

/**
 * OpenCode's JSON events each carry a complete part: text, reasoning, or a
 * finished tool call
 */
function createOpenCodeParser() {
  let sessionId: string | undefined;
  let wroteText = false;
  return (line: any): AgentEvent[] => {
    const events: AgentEvent[] = [];
    if (typeof line.sessionID === "string" && line.sessionID !== sessionId) {
      sessionId = line.sessionID;
      events.push({ type: "session", id: line.sessionID });
    }
    const part = line.part ?? {};
    switch (line.type) {
      case "text":
        if (typeof part.text === "string" && part.text) {
          events.push({
            type: "text",
            text: `${wroteText ? "\n\n" : ""}${part.text}`,
          });
          wroteText = true;
        }
        break;
      case "reasoning":
        if (typeof part.text === "string" && part.text) {
          events.push({ type: "reasoning", text: part.text });
        }
        break;
      case "tool_use": {
        const summary = summarizeToolCall(
          part.tool ?? "Tool",
          part.state?.input,
        );
        events.push({
          type: "tool",
          summary:
            part.state?.status === "error" ? `${summary} (failed)` : summary,
        });
        break;
      }
      case "step_finish": {
        // One per model call, each priced by OpenCode
        const spend = openCodeSpend(part);
        if (spend) {
          events.push({ type: "spend", spend });
        }
        break;
      }
      case "error": {
        const error = line.error ?? line;
        const message =
          error?.data?.message ?? error?.message ?? error?.name ?? "run failed";
        events.push({ type: "error", message: String(message) });
        break;
      }
    }
    return events;
  };
}

const openCode: ExternalAgentDefinition = {
  displayName: "OpenCode",
  command: "opencode",
  installUrl: "https://opencode.ai/docs/",
  // The prompt is read from stdin
  args: ({ cwd, approval, model, sessionId }) => [
    "run",
    "--format",
    "json",
    "--thinking",
    "--dir",
    cwd,
    ...OPENCODE_APPROVAL_ARGS[approval],
    // provider/model, e.g. anthropic/claude-sonnet-4-5
    ...(model ? ["--model", model] : []),
    ...(sessionId ? ["--session", sessionId] : []),
  ],
  stdin: ({ prompt }) => prompt,
  createParser: createOpenCodeParser,
};

// Pi asks for no approvals; what it may do is set by the tools it gets
const PI_TOOLS: Record<ExternalAgentApproval, string[]> = {
  "read-only": ["--tools", "read,grep,find,ls"],
  edit: ["--tools", "read,grep,find,ls,edit,write"],
  full: [],
};

/** Pi's JSON mode: a session header, then agent, message and tool events */
function createPiParser() {
  return (line: any): AgentEvent[] => {
    switch (line.type) {
      case "session":
        return typeof line.id === "string"
          ? [{ type: "session", id: line.id }]
          : [];
      case "message_update": {
        const event = line.assistantMessageEvent ?? {};
        if (event.type === "text_delta" && typeof event.delta === "string") {
          return [{ type: "text", text: event.delta }];
        }
        if (
          event.type === "thinking_delta" &&
          typeof event.delta === "string"
        ) {
          return [{ type: "reasoning", text: event.delta }];
        }
        if (event.type === "error") {
          const error = event.error;
          const message =
            (typeof error === "string" ? error : error?.errorMessage) ??
            event.reason ??
            "run failed";
          return [{ type: "error", message: String(message) }];
        }
        return [];
      }
      case "message_end": {
        // One per model call, each priced by Pi
        const spend =
          line.message?.role === "assistant"
            ? piSpend(line.message.usage)
            : undefined;
        return spend ? [{ type: "spend", spend }] : [];
      }
      case "tool_execution_start":
        return [
          {
            type: "tool",
            summary: summarizeToolCall(line.toolName ?? "Tool", line.args),
          },
        ];
      case "auto_retry_end":
        return line.success === false && line.finalError
          ? [{ type: "error", message: String(line.finalError) }]
          : [];
      // Nothing more runs after this, retries and queued work included
      case "agent_settled":
        return [{ type: "end" }];
      default:
        return [];
    }
  };
}

const pi: ExternalAgentDefinition = {
  displayName: "Pi",
  command: "pi",
  installUrl: "https://pi.dev",
  // The prompt is read from stdin
  args: ({ approval, model, sessionId }) => [
    "--mode",
    "json",
    ...PI_TOOLS[approval],
    // provider/id, e.g. anthropic/claude-sonnet-4-5
    ...(model ? ["--model", model] : []),
    ...(sessionId ? ["--session-id", sessionId] : []),
  ],
  stdin: ({ prompt }) => prompt,
  createParser: createPiParser,
};

// Headless runs can't answer approval prompts, so each level turns them off
// and limits the tools instead; the sandbox stays on except for full
const MUSE_APPROVAL_ARGS: Record<ExternalAgentApproval, string[]> = {
  "read-only": ["--disable-approval", "--disable-write", "--disable-shell"],
  edit: ["--disable-approval"],
  full: ["--yolo"],
};

/** Muse Code's exec stream: session records wrapping typed payloads */
function createMuseParser() {
  let sessionId: string | undefined;
  return (line: any): AgentEvent[] => {
    const events: AgentEvent[] = [];
    if (
      line.stream?.kind === "session" &&
      typeof line.stream.id === "string" &&
      line.stream.id !== sessionId
    ) {
      sessionId = line.stream.id;
      events.push({ type: "session", id: line.stream.id });
    }
    const type: string = line.payload_type ?? "";
    const payload = line.payload ?? {};
    if (type === "run.usage" || type === "exec.usage") {
      // Taken as the run's total so far, so a repeat doesn't count twice
      const spend = museSpend(payload);
      if (spend) {
        events.push({ type: "spend", spend, total: true });
      }
    } else if (type === "run.output.delta") {
      if (typeof payload.text === "string" && payload.text) {
        events.push({ type: "text", text: payload.text });
      }
    } else if (type.startsWith("run.terminal.")) {
      if (payload.terminal !== "completed") {
        events.push({
          type: "error",
          message: String(
            payload.reason?.message ??
              payload.reason ??
              `run ended: ${payload.terminal ?? type}`,
          ),
        });
      }
      events.push({ type: "end" });
    } else if (type.startsWith("tool.") && type.endsWith(".started")) {
      const name = payload.tool_name ?? payload.name ?? payload.tool;
      if (typeof name === "string") {
        events.push({
          type: "tool",
          summary: summarizeToolCall(
            name,
            payload.arguments ?? payload.input ?? payload.args,
          ),
        });
      }
    }
    return events;
  };
}

const museCode: ExternalAgentDefinition = {
  displayName: "Muse Code",
  command: "muse",
  installUrl: "https://dev.meta.ai/docs/muse-code",
  apiKeyEnv: "META_API_KEY",
  promptFile: true,
  args: ({ cwd, approval, model, sessionId, webSearch, promptFile }) => [
    "exec",
    "--json",
    "--workspace",
    cwd,
    ...MUSE_APPROVAL_ARGS[approval],
    ...(webSearch === "off" ? ["--disable-web-tools"] : []),
    ...(model ? ["--model", model] : []),
    ...(sessionId ? ["--session-id", sessionId] : []),
    "--prompt-file",
    promptFile ?? "",
  ],
  stdin: () => "",
  createParser: createMuseParser,
};

export const EXTERNAL_AGENTS: Record<
  ExternalAgentProvider,
  ExternalAgentDefinition
> = {
  "claude-code": claudeCode,
  codex,
  "grok-build": grokBuild,
  antigravity,
  "mistral-vibe": mistralVibe,
  opencode: openCode,
  pi,
  "muse-code": museCode,
};

export type { AgentRunOptions };
