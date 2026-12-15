import { createHash } from "node:crypto";
import {
  ChatCompletion,
  ChatCompletionChunk,
  ChatCompletionCreateParams,
  ChatCompletionCreateParamsNonStreaming,
  ChatCompletionCreateParamsStreaming,
  ChatCompletionMessageParam,
  Completion,
  CompletionUsage,
  Model,
} from "openai/resources/index";
import type { ExternalAgentConfig } from "../../types.js";
import {
  chatChunkFromDelta,
  chatCompletion,
  usageChatChunk,
} from "../../util.js";
import {
  DEEP_RESEARCH_INSTRUCTIONS,
  type WebSearchMode,
} from "../../webSearch.js";
import type {
  BaseLlmApi,
  CreateRerankResponse,
  FimCreateParamsStreaming,
} from "../base.js";
import { EXTERNAL_AGENTS } from "./agents.js";
import type { ExternalAgentProvider } from "./types.js";
import { runExternalAgent } from "./runAgent.js";
import { addSpend, subtractSpend } from "./spend.js";
import {
  clearUsageLimit,
  type ExternalAgentUsage,
  getExternalAgentUsage,
  isUsageLimitMessage,
  recordUsage,
  recordUsageLimit,
} from "./usage.js";
import {
  TOOL_LINE_MARKER,
  type AgentSpend,
  type AgentToolServer,
  type ExternalAgentDefinition,
} from "./types.js";

/** Conversations remembered for resuming their agent session */
const MAX_REMEMBERED_SESSIONS = 200;
const MAX_TOOL_SUMMARY_LENGTH = 120;

function messageText(message: ChatCompletionMessageParam): string {
  const { content } = message;
  if (typeof content === "string") {
    return content;
  }
  return (content ?? [])
    .map((part) =>
      part.type === "text"
        ? part.text
        : part.type === "image_url"
          ? "[image omitted]"
          : "",
    )
    .join("\n");
}

/** Shortens absolute paths inside the workspace, e.g. in "Read /repo/a.ts" */
function relativeToWorkspace(text: string, cwd: string): string {
  const variants = new Set([
    cwd,
    cwd.replace(/\\/g, "/"),
    cwd.replace(/\//g, "\\"),
  ]);
  let result = text;
  for (const prefix of variants) {
    const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    result = result.replace(new RegExp(`${escaped}[\\\\/]?`, "gi"), "");
  }
  return result;
}

function conversationKey(userMessages: string[]): string {
  return createHash("sha256")
    .update(JSON.stringify(userMessages))
    .digest("hex");
}

const SEARCH_SERVER_INSTRUCTIONS =
  "For web searches, use the search_web tool from the aivenue MCP server; your built-in web search is turned off.";

/** The request body, with the chat's web search mode and Aivenue's tools */
export type ExternalAgentChatParams = ChatCompletionCreateParams & {
  web_search?: WebSearchMode;
  /** An MCP server with Aivenue's tools (memory, search_web) */
  aivenue_tools?: AgentToolServer;
  /** Saved memories and how to use them, given at the start of a session */
  memory_prompt?: string;
};

/**
 * Chat with a coding agent the user installed and signed in to themselves.
 * Each request runs one agent turn in the workspace. The agent uses its own
 * tools, so Aivenue's tools and system prompt are not passed on; its tool
 * activity is shown inline in the reply.
 */
export class ExternalAgentApi implements BaseLlmApi {
  private readonly agent: ExternalAgentDefinition;
  /** Hash of a conversation's user messages -> agent session to resume */
  private readonly sessions = new Map<string, string>();

  constructor(
    private readonly config: ExternalAgentConfig,
    agent: ExternalAgentDefinition = EXTERNAL_AGENTS[config.provider],
  ) {
    this.agent = agent;
  }

  async *chatCompletionStream(
    body: ChatCompletionCreateParamsStreaming,
    signal: AbortSignal,
  ): AsyncGenerator<ChatCompletionChunk> {
    const turns = body.messages.filter(
      (message) => message.role === "user" || message.role === "assistant",
    );
    const latest = turns[turns.length - 1];
    if (!latest || latest.role !== "user") {
      throw new Error(
        `${this.agent.displayName} needs a message to respond to`,
      );
    }

    const userMessages = turns
      .filter((message) => message.role === "user")
      .map(messageText);
    const sessionId =
      userMessages.length > 1
        ? this.sessions.get(conversationKey(userMessages.slice(0, -1)))
        : undefined;

    // Without a session to resume (e.g. after a restart), pass the earlier
    // conversation along so the agent has its context
    const earlier = turns.slice(0, -1);
    const prompt =
      sessionId || earlier.length === 0
        ? messageText(latest)
        : [
            "Earlier in this conversation:",
            ...earlier.map(
              (message) =>
                `${message.role === "user" ? "User" : "Assistant"}: ${messageText(message)}`,
            ),
            "",
            "Reply to this message:",
            messageText(latest),
          ].join("\n\n");

    const {
      web_search: webSearch,
      aivenue_tools: requestedTools,
      memory_prompt: memoryPrompt,
    } = body as ExternalAgentChatParams;
    // Search off takes search_web out too
    const tools = requestedTools?.tools.filter(
      (tool) => tool !== "search_web" || webSearch !== "off",
    );
    const toolServer =
      requestedTools && tools?.length && this.agent.supportsToolServer
        ? { url: requestedTools.url, tools }
        : undefined;
    const fullPrompt = [
      // A resumed session already has the memories
      sessionId ? undefined : memoryPrompt,
      webSearch === "deep" ? DEEP_RESEARCH_INSTRUCTIONS : undefined,
      toolServer?.tools.includes("search_web")
        ? SEARCH_SERVER_INSTRUCTIONS
        : undefined,
      prompt,
    ]
      .filter(Boolean)
      .join("\n\n");

    const model =
      body.model && body.model !== "default" ? body.model : undefined;
    let output = "";
    const chunk = (delta: ChatCompletionChunk.Choice["delta"]) =>
      chatChunkFromDelta({ delta, model: body.model, finish_reason: null });

    const cwd = this.config.env?.cwd ?? process.cwd();
    const provider = this.config.provider;
    let runSessionId = sessionId;
    let spend: AgentSpend | undefined;
    // Agents that only keep a session total: the run is the difference
    const spendBefore =
      sessionId && this.agent.readSessionSpend
        ? await this.agent.readSessionSpend(sessionId)
        : undefined;
    try {
      for await (const event of runExternalAgent(
        this.agent,
        {
          prompt: fullPrompt,
          cwd,
          approval: this.config.env?.approval ?? "edit",
          model,
          sessionId,
          webSearch,
          toolServer,
          apiKey: this.config.apiKey,
        },
        signal,
      )) {
        switch (event.type) {
          case "text": {
            // A tool line already ends with a blank line
            const text = output.endsWith("\n\n")
              ? event.text.replace(/^\n+/, "")
              : event.text;
            output += text;
            yield chunk({ content: text });
            break;
          }
          case "reasoning":
            yield chunk({ reasoning_content: event.text } as any);
            break;
          case "tool": {
            // Each tool call on its own line, set apart from the reply text
            const separator = output && !output.endsWith("\n\n") ? "\n\n" : "";
            let summary = relativeToWorkspace(event.summary, cwd).replace(
              /[*_`]/g,
              "",
            );
            if (summary.length > MAX_TOOL_SUMMARY_LENGTH) {
              summary = `${summary.slice(0, MAX_TOOL_SUMMARY_LENGTH - 1)}…`;
            }
            const line = `${separator}*${TOOL_LINE_MARKER}${summary}*\n\n`;
            output += line;
            yield chunk({ content: line });
            break;
          }
          case "session":
            runSessionId = event.id;
            this.rememberSession(conversationKey(userMessages), event.id);
            break;
          case "usage":
            recordUsage(provider, event.limits);
            break;
          case "spend":
            spend =
              event.total || !spend
                ? event.spend
                : addSpend(spend, event.spend);
            break;
          case "error":
            throw new Error(`${this.agent.displayName}: ${event.message}`);
        }
      }
      clearUsageLimit(provider);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!signal.aborted && isUsageLimitMessage(message)) {
        // The GUI asks for the usage after a failed run to offer a resume
        await this.refreshUsage(runSessionId);
        recordUsageLimit(provider, message);
      }
      throw error;
    }
    await this.refreshUsage(runSessionId);

    if (!spend && runSessionId && this.agent.readSessionSpend) {
      const after = await this.agent.readSessionSpend(runSessionId);
      spend = after ? subtractSpend(after, spendBefore) : undefined;
    }
    if (spend) {
      yield usageChatChunk({ model: body.model, usage: spendToUsage(spend) });
    }

    yield chatChunkFromDelta({
      delta: {},
      model: body.model,
      finish_reason: "stop",
    });
  }

  async chatCompletionNonStream(
    body: ChatCompletionCreateParamsNonStreaming,
    signal: AbortSignal,
  ): Promise<ChatCompletion> {
    let content = "";
    for await (const chunk of this.chatCompletionStream(
      { ...body, stream: true },
      signal,
    )) {
      content += chunk.choices[0]?.delta?.content ?? "";
    }
    return chatCompletion({ content, model: body.model });
  }

  /** For agents that keep usage on disk, read what the last run left there */
  private async refreshUsage(sessionId?: string) {
    const limits = await this.agent
      .readUsage?.(sessionId)
      .catch(() => undefined);
    if (limits?.length) {
      recordUsage(this.config.provider, limits);
    }
  }

  private rememberSession(key: string, sessionId: string) {
    this.sessions.delete(key);
    this.sessions.set(key, sessionId);
    if (this.sessions.size > MAX_REMEMBERED_SESSIONS) {
      this.sessions.delete(this.sessions.keys().next().value!);
    }
  }

  private chatOnly(): never {
    throw new Error(
      `${this.agent.displayName} runs as a chat agent, so it can't be used for autocomplete, edits, embeddings or reranking. Use another model for those roles.`,
    );
  }

  async completionNonStream(): Promise<Completion> {
    this.chatOnly();
  }

  async *completionStream(): AsyncGenerator<Completion> {
    this.chatOnly();
  }

  async *fimStream(
    _body: FimCreateParamsStreaming,
  ): AsyncGenerator<ChatCompletionChunk> {
    this.chatOnly();
  }

  async embed(): Promise<never> {
    this.chatOnly();
  }

  async rerank(): Promise<CreateRerankResponse> {
    this.chatOnly();
  }

  async list(): Promise<Model[]> {
    return [];
  }
}

/**
 * What is known about an agent's usage. Agents that keep it on disk (Codex)
 * are read even before Aivenue has run them
 */
export async function loadExternalAgentUsage(
  provider: ExternalAgentProvider,
): Promise<ExternalAgentUsage | undefined> {
  const known = getExternalAgentUsage(provider);
  const readUsage = EXTERNAL_AGENTS[provider].readUsage;
  if (readUsage && !known?.limits.length) {
    const limits = await readUsage().catch(() => undefined);
    if (limits?.length) {
      recordUsage(provider, limits);
    }
  }
  return getExternalAgentUsage(provider);
}

/**
 * A run's spend as OpenAI usage, with the agent's own price as cost_usd
 * (not an OpenAI field; Aivenue's core reads it)
 */
export function spendToUsage(spend: AgentSpend): CompletionUsage {
  return {
    prompt_tokens: spend.inputTokens,
    completion_tokens: spend.outputTokens,
    total_tokens: spend.inputTokens + spend.outputTokens,
    ...(spend.cachedTokens !== undefined && {
      prompt_tokens_details: { cached_tokens: spend.cachedTokens },
    }),
    ...(spend.reasoningTokens !== undefined && {
      completion_tokens_details: { reasoning_tokens: spend.reasoningTokens },
    }),
    ...(spend.costUsd !== undefined && { cost_usd: spend.costUsd }),
  } as CompletionUsage;
}
