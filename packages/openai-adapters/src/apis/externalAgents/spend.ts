import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import type { AgentSpend } from "./types.js";

/**
 * Each agent reports what a run used in its own shape. These turn those into
 * one: input counts everything the model read (cached input included), output
 * everything it wrote (reasoning included).
 */

const num = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) ? value : 0;

const optional = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

/**
 * Anthropic-style usage, where cached input is counted apart from input
 * (Claude Code's result, Grok Build's end)
 */
export function anthropicStyleSpend(
  usage: any,
  costUsd?: unknown,
): AgentSpend | undefined {
  if (!usage || typeof usage !== "object") {
    return undefined;
  }
  const cached = num(usage.cache_read_input_tokens);
  return {
    inputTokens:
      num(usage.input_tokens) + cached + num(usage.cache_creation_input_tokens),
    outputTokens: num(usage.output_tokens),
    cachedTokens: cached || undefined,
    reasoningTokens:
      optional(usage.reasoning_tokens) ??
      optional(usage.output_tokens_details?.thinking_tokens),
    costUsd: optional(costUsd),
  };
}

/** Codex's turn.completed: input already includes the cached part */
export function codexSpend(usage: any): AgentSpend | undefined {
  if (!usage || typeof usage !== "object") {
    return undefined;
  }
  return {
    inputTokens: num(usage.input_tokens),
    outputTokens: num(usage.output_tokens) + num(usage.reasoning_output_tokens),
    cachedTokens: optional(usage.cached_input_tokens) || undefined,
    reasoningTokens: optional(usage.reasoning_output_tokens) || undefined,
  };
}

/** Antigravity's result: output already includes thinking */
export function antigravitySpend(usage: any): AgentSpend | undefined {
  if (!usage || typeof usage !== "object") {
    return undefined;
  }
  return {
    inputTokens: num(usage.input_tokens),
    outputTokens: num(usage.output_tokens),
    cachedTokens: optional(usage.cache_read_tokens) || undefined,
    reasoningTokens: optional(usage.thinking_tokens) || undefined,
  };
}

/** Pi's assistant message usage, priced by Pi */
export function piSpend(usage: any): AgentSpend | undefined {
  if (!usage || typeof usage !== "object") {
    return undefined;
  }
  const cached = num(usage.cacheRead);
  return {
    inputTokens: num(usage.input) + cached + num(usage.cacheWrite),
    outputTokens: num(usage.output),
    cachedTokens: cached || undefined,
    costUsd: optional(usage.cost?.total),
  };
}

/** One OpenCode step-finish part, priced by OpenCode */
export function openCodeSpend(part: any): AgentSpend | undefined {
  const tokens = part?.tokens;
  if (!tokens || typeof tokens !== "object") {
    return undefined;
  }
  const cached = num(tokens.cache?.read);
  return {
    inputTokens: num(tokens.input) + cached + num(tokens.cache?.write),
    outputTokens: num(tokens.output) + num(tokens.reasoning),
    cachedTokens: cached || undefined,
    reasoningTokens: optional(tokens.reasoning) || undefined,
    costUsd: optional(part.cost),
  };
}

/** Muse Code's run usage, flat or under `usage` */
export function museSpend(payload: any): AgentSpend | undefined {
  const usage = payload?.usage ?? payload;
  if (
    !usage ||
    typeof usage !== "object" ||
    (usage.input_tokens === undefined && usage.output_tokens === undefined)
  ) {
    return undefined;
  }
  return {
    inputTokens: num(usage.input_tokens),
    outputTokens: num(usage.output_tokens),
    cachedTokens:
      optional(usage.cached_tokens ?? usage.cache_read) || undefined,
    reasoningTokens: optional(usage.reasoning) || undefined,
  };
}

/** Mistral Vibe's session summary: the session's token use so far */
export function vibeSessionSpend(summary: any): AgentSpend | undefined {
  const usage = summary?.entry?.session?.tokenUsage;
  if (!usage || typeof usage !== "object") {
    return undefined;
  }
  return {
    inputTokens: num(usage.inputTokens),
    outputTokens: num(usage.outputTokens),
    cachedTokens: optional(usage.cachedInputTokens) || undefined,
  };
}

/** Vibe only writes token counts to its session folder, not its output */
export async function readVibeSessionSpend(
  sessionId: string,
): Promise<AgentSpend | undefined> {
  const home = process.env.VIBE_HOME || join(homedir(), ".vibe");
  try {
    const summary = await readFile(
      join(
        home,
        "logs",
        "session",
        "unified",
        sessionId,
        "listing-summary.json",
      ),
      "utf8",
    );
    return vibeSessionSpend(JSON.parse(summary));
  } catch {
    return undefined;
  }
}

export function addSpend(a: AgentSpend, b: AgentSpend): AgentSpend {
  const sum = (x?: number, y?: number) =>
    x === undefined && y === undefined ? undefined : (x ?? 0) + (y ?? 0);
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    cachedTokens: sum(a.cachedTokens, b.cachedTokens),
    reasoningTokens: sum(a.reasoningTokens, b.reasoningTokens),
    costUsd: sum(a.costUsd, b.costUsd),
  };
}

/** What a session used between two of its totals */
export function subtractSpend(
  after: AgentSpend,
  before: AgentSpend | undefined,
): AgentSpend {
  if (!before) {
    return after;
  }
  const diff = (x?: number, y?: number) =>
    x === undefined ? undefined : Math.max(0, x - (y ?? 0));
  return {
    inputTokens: Math.max(0, after.inputTokens - before.inputTokens),
    outputTokens: Math.max(0, after.outputTokens - before.outputTokens),
    cachedTokens: diff(after.cachedTokens, before.cachedTokens),
    reasoningTokens: diff(after.reasoningTokens, before.reasoningTokens),
    costUsd: diff(after.costUsd, before.costUsd),
  };
}
