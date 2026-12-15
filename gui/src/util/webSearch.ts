import { createSelector } from "@reduxjs/toolkit";
import { ModelDescription } from "core";
import type { WebSearchMode } from "core/llm/webSearchModes";

import { ModelProviderTags } from "../components/modelSelection/utils";
import { providers } from "../pages/AddNewModel/configs/providers";
import { selectSelectedChatModel } from "../redux/slices/configSlice";
import type { RootState } from "../redux/store";

/** Search with the installed agent's own search, or the user's search service */
export type WebSearchSource = "agent" | "aivenue";

// Agents Aivenue can hand its search tool for a single run (see
// supportsToolServer in @aivenue/openai-adapters)
const AGENTS_WITH_SEARCH_SERVER = ["claude-code", "codex"];

const BACKEND_NAMES: Record<string, string> = {
  searxng: "SearXNG",
  brave: "Brave",
  tavily: "Tavily",
};

/** The installed agent the model runs, e.g. "Claude Code" */
export function installedAgentName(
  model: ModelDescription | null | undefined,
): string | undefined {
  if (!model) {
    return undefined;
  }
  const provider = Object.values(providers).find(
    (provider) =>
      provider?.provider === model.underlyingProviderName &&
      provider.tags?.includes(ModelProviderTags.InstalledAgent),
  );
  return provider?.title;
}

export interface WebSearchSettings {
  mode: WebSearchMode;
  /** Installed agents search with their own tools by default */
  agentName?: string;
  /** The user's search service, e.g. "SearXNG", if one is configured */
  backendName?: string;
  /** Sources the selected model can search with */
  sources: WebSearchSource[];
  source?: WebSearchSource;
}

export const selectWebSearchSettings = createSelector(
  [
    selectSelectedChatModel,
    (state: RootState) => state.config.config.webSearchProvider,
    (state: RootState) => state.ui.webSearchSources,
    (state: RootState) => state.ui.webSearchMode,
  ],
  (model, provider, rememberedSources, mode): WebSearchSettings => {
    const agentName = installedAgentName(model);
    const backendName = provider ? BACKEND_NAMES[provider] : undefined;

    const sources: WebSearchSource[] = [];
    if (agentName) {
      sources.push("agent");
    }
    if (
      backendName &&
      (!agentName ||
        AGENTS_WITH_SEARCH_SERVER.includes(model!.underlyingProviderName))
    ) {
      sources.push("aivenue");
    }

    const remembered = model ? rememberedSources[model.title] : undefined;
    const source =
      remembered && sources.includes(remembered) ? remembered : sources[0];

    return { mode, agentName, backendName, sources, source };
  },
);
