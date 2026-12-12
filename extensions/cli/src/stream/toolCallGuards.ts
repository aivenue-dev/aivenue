import { randomUUID } from "node:crypto";

import type { ChatHistoryItem } from "core/index.js";

import type { ToolCall } from "../tools/types.js";

/**
 * Gives each tool call an id not used before in the conversation.
 * Some providers reuse ids across turns (or within one), which left
 * several results for one id in the history, so a provider could not
 * tell which call a result belonged to.
 */
export function ensureUniqueToolCallIds(
  toolCalls: ToolCall[],
  chatHistory: ChatHistoryItem[],
): void {
  const usedIds = new Set<string>();
  for (const item of chatHistory) {
    for (const state of item.toolCallStates ?? []) {
      usedIds.add(state.toolCallId);
    }
  }
  for (const toolCall of toolCalls) {
    if (usedIds.has(toolCall.id)) {
      toolCall.id = `${toolCall.id}_${randomUUID().slice(0, 8)}`;
    }
    usedIds.add(toolCall.id);
  }
}

/** Turns in a row with the very same tool calls before the CLI stops. */
export const MAX_IDENTICAL_TOOL_CALL_TURNS = 3;

/**
 * Stops a model that keeps requesting exactly the same tool calls (same
 * tools, same arguments) turn after turn, instead of running them forever.
 */
export class RepeatedToolCallGuard {
  private lastSignature: string | undefined;
  private repeats = 0;

  /** Throws when the calls are the same as in the previous turns. */
  check(toolCalls: ToolCall[]): void {
    if (toolCalls.length === 0) {
      this.lastSignature = undefined;
      this.repeats = 0;
      return;
    }
    const signature = JSON.stringify(
      toolCalls.map((tc) => [tc.name, tc.argumentsStr]),
    );
    this.repeats = signature === this.lastSignature ? this.repeats + 1 : 1;
    this.lastSignature = signature;
    if (this.repeats >= MAX_IDENTICAL_TOOL_CALL_TURNS) {
      const names = toolCalls.map((tc) => tc.name).join(", ");
      throw new Error(
        `The model requested the same tool calls (${names}) with the same arguments ${MAX_IDENTICAL_TOOL_CALL_TURNS} turns in a row. Stopped to avoid a loop.`,
      );
    }
  }
}
