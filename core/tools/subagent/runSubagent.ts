import { ChatMessage, ILLM, Tool, ToolCall, ToolExtras } from "../..";
import { SubagentDefinition } from "../../config/markdown/agentFolders";
import { renderChatMessage } from "../../util/messageContent";
import { BuiltInToolNames } from "../builtIn";
import { callTool } from "../callTool";
import { safeParseToolCallArgs } from "../parseArgs";

/** Model turns a sub-agent gets before it must report */
export const MAX_SUBAGENT_TURNS = 30;
const TIMEOUT_MS = 15 * 60_000;
/** Tool output past this is cut, so one big file can't fill its context */
const MAX_TOOL_OUTPUT = 40_000;

const SUBAGENT_NOTE = `You are a sub-agent: another agent gave you the task below and will read your final message. You can read and search, but not edit files or run commands. When you're done, reply with a concise report of what you found, with file paths and line numbers where they help. Don't ask questions; nobody can answer them.`;

/** The tools a sub-agent may use: built-in ones that only read */
export function subagentTools(tools: Tool[]): Tool[] {
  return tools.filter(
    (tool) =>
      tool.readonly &&
      !tool.uri &&
      tool.function.name !== BuiltInToolNames.Subagent,
  );
}

/** Streams one model turn, joining the text and tool-call fragments */
export async function collectTurn(
  llm: ILLM,
  messages: ChatMessage[],
  signal: AbortSignal,
  tools: Tool[],
): Promise<{ content: string; toolCalls: ToolCall[] }> {
  let content = "";
  const calls: ToolCall[] = [];
  for await (const chunk of llm.streamChat(messages, signal, { tools })) {
    if (chunk.role !== "assistant") {
      continue;
    }
    content += renderChatMessage(chunk);
    for (const delta of chunk.toolCalls ?? []) {
      let call =
        (delta.index === undefined ? undefined : calls[delta.index]) ??
        (delta.id ? calls.find((c) => c.id === delta.id) : undefined);
      if (!call || (delta.id && call.id && delta.id !== call.id)) {
        call = {
          id: delta.id ?? `subagent_call_${calls.length}`,
          type: "function",
          function: { name: "", arguments: "" },
        };
        if (delta.index !== undefined && !calls[delta.index]) {
          calls[delta.index] = call;
        } else {
          calls.push(call);
        }
      }
      call.function.name += delta.function?.name ?? "";
      call.function.arguments += delta.function?.arguments ?? "";
    }
  }
  return {
    content: content.trim(),
    toolCalls: calls.filter((call) => call && call.function.name),
  };
}

async function runToolCall(
  call: ToolCall,
  tools: Tool[],
  extras: ToolExtras,
): Promise<string> {
  const name = call.function.name;
  const tool = tools.find((t) => t.function.name === name);
  if (!tool) {
    return `${name} isn't available to sub-agents: they can only read and search.`;
  }
  try {
    const args = safeParseToolCallArgs(call);
    const processed = tool.preprocessArgs
      ? await tool.preprocessArgs(args, { ide: extras.ide })
      : undefined;
    const base = tool.defaultToolPolicy ?? "allowedWithPermission";
    const policy = tool.evaluateToolCallPolicy
      ? tool.evaluateToolCallPolicy(base, args, processed)
      : base;
    // Nobody can approve a sub-agent's calls, so what needs approval is denied
    if (policy !== "allowedWithoutPermission") {
      return `${name} with these arguments needs the user's approval, which sub-agents can't ask for. Leave it to the agent that called you.`;
    }
    const { contextItems, errorMessage } = await callTool(tool, call, {
      ...extras,
      tool,
      toolCallId: undefined,
      onPartialOutput: undefined,
    });
    const output =
      errorMessage ??
      contextItems.map((item) => item.content).join("\n\n") ??
      "";
    return output.length > MAX_TOOL_OUTPUT
      ? `${output.slice(0, MAX_TOOL_OUTPUT)}\n\n[Cut at ${MAX_TOOL_OUTPUT} characters]`
      : output || "(no output)";
  } catch (e) {
    return `${name} failed: ${e instanceof Error ? e.message : String(e)}`;
  }
}

/** A line for the progress shown while the sub-agent works */
function describeCall(call: ToolCall): string {
  const args = safeParseToolCallArgs(call);
  const detail = [
    args.filepath,
    args.query,
    args.pattern,
    args.dirPath,
    args.url,
  ]
    .filter((value) => typeof value === "string" && value)
    .join(" ");
  return detail ? `${call.function.name} ${detail}` : call.function.name;
}

/**
 * Runs a sub-agent on a task with the model that called it, and returns its
 * final message
 */
export async function runSubagent(
  agent: SubagentDefinition,
  task: string,
  extras: ToolExtras,
): Promise<string> {
  const tools = subagentTools(extras.config.tools);
  const messages: ChatMessage[] = [
    { role: "system", content: `${agent.prompt}\n\n${SUBAGENT_NOTE}` },
    { role: "user", content: task },
  ];
  const steps: string[] = [];
  const report = (line: string) => {
    steps.push(line);
    if (extras.toolCallId && extras.onPartialOutput) {
      extras.onPartialOutput({
        toolCallId: extras.toolCallId,
        contextItems: [
          {
            name: agent.name,
            description: "Progress",
            content: steps.join("\n"),
          },
        ],
      });
    }
  };

  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    let last = "";
    for (let turn = 0; turn < MAX_SUBAGENT_TURNS; turn++) {
      const { content, toolCalls } = await collectTurn(
        extras.llm,
        messages,
        abort.signal,
        tools,
      );
      last = content || last;
      messages.push({
        role: "assistant",
        content,
        ...(toolCalls.length ? { toolCalls } : {}),
      });
      if (toolCalls.length === 0) {
        return content || "The sub-agent finished without a report.";
      }
      for (const call of toolCalls) {
        report(describeCall(call));
        messages.push({
          role: "tool",
          content: await runToolCall(call, tools, extras),
          toolCallId: call.id,
        });
      }
    }
    return `${last}\n\n[The sub-agent stopped after ${MAX_SUBAGENT_TURNS} turns, so this may be incomplete.]`;
  } catch (e) {
    if (abort.signal.aborted) {
      throw new Error(
        `${agent.name} took longer than ${TIMEOUT_MS / 60_000} minutes and was stopped.`,
      );
    }
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
