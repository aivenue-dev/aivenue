import type { WebSearchConfig } from "@aivenue/config-yaml";
import {
  DEEP_RESEARCH_INSTRUCTIONS,
  isExternalAgentProvider,
  type WebSearchMode,
} from "@aivenue/openai-adapters";
import { searchWeb } from "core/util/webSearch.js";
import { getWebSearchMcpUrl } from "core/util/webSearchMcpServer.js";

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

/** Request fields that tell an installed agent how to search */
export async function agentWebSearchFields(
  provider: string,
): Promise<Record<string, string>> {
  if (!isExternalAgentProvider(provider)) {
    return {};
  }
  const fields: Record<string, string> = { web_search: state.mode };
  if (state.mode !== "off" && state.source === "aivenue") {
    const config = await getWebSearchConfig();
    if (!config) {
      throw new Error(
        "Searching with Aivenue needs a webSearch block in config.yaml. Run /search agent to use the agent's own search.",
      );
    }
    fields.web_search_mcp_url = await getWebSearchMcpUrl((query) =>
      searchWeb(config, query, fetch),
    );
  }
  return fields;
}
