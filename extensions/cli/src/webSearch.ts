import type { WebSearchConfig } from "@aivenue/config-yaml";
import {
  DEEP_RESEARCH_INSTRUCTIONS,
  isExternalAgentProvider,
  type WebSearchMode,
} from "@aivenue/openai-adapters";
import {
  type AgentTool,
  serveAgentTools,
  webSearchAgentTool,
} from "core/util/agentToolServer.js";
import { searchWeb } from "core/util/webSearch.js";

import { agentMemory } from "./memory.js";
import { SERVICE_NAMES, serviceContainer } from "./services/index.js";
import type { ConfigServiceState } from "./services/types.js";

/** Installed agents search with their own search, or the user's service */
export type WebSearchSource = "agent" | "aivenue";

const state: { mode: WebSearchMode; source: WebSearchSource } = {
  mode: "web",
  source: "agent",
};

export function getWebSearchState() {
  return { ...state };
}

export function setWebSearchMode(mode: WebSearchMode) {
  state.mode = mode;
}

export function setWebSearchSource(source: WebSearchSource) {
  state.source = source;
}

export async function getWebSearchConfig(): Promise<
  WebSearchConfig | undefined
> {
  const configState = await serviceContainer.get<ConfigServiceState>(
    SERVICE_NAMES.CONFIG,
  );
  return configState.config?.webSearch;
}

export async function runWebSearch(query: string) {
  return searchWeb(await getWebSearchConfig(), query, fetch);
}

/** Whether this model gets the WebSearch tool (installed agents use their own) */
export async function usesWebSearchTool(provider: string): Promise<boolean> {
  return (
    state.mode !== "off" &&
    !isExternalAgentProvider(provider) &&
    !!(await getWebSearchConfig())
  );
}

export async function withDeepResearch(
  systemMessage: string,
  provider: string,
): Promise<string> {
  return state.mode === "deep" && (await usesWebSearchTool(provider))
    ? `${systemMessage}\n\n${DEEP_RESEARCH_INSTRUCTIONS}`
    : systemMessage;
}

/**
 * Request fields for an installed agent: how to search, and Aivenue's tools
 * (memory, and search with the user's service) from a local MCP server
 */
export async function agentRequestFields(
  provider: string,
): Promise<Record<string, unknown>> {
  if (!isExternalAgentProvider(provider)) {
    return {};
  }
  const fields: Record<string, unknown> = { web_search: state.mode };
  const tools: AgentTool[] = [];
  if (state.mode !== "off" && state.source === "aivenue") {
    const config = await getWebSearchConfig();
    if (!config) {
      throw new Error(
        "Searching with Aivenue needs a webSearch block in config.yaml. Run /search agent to use the agent's own search.",
      );
    }
    tools.push(webSearchAgentTool((query) => searchWeb(config, query, fetch)));
  }
  const memory = await agentMemory();
  if (memory) {
    tools.push(...memory.tools);
    fields.memory_prompt = memory.prompt;
  }
  if (tools.length) {
    fields.aivenue_tools = await serveAgentTools(tools);
  }
  return fields;
}
