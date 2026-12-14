import { createSelector } from "@reduxjs/toolkit";
import { Tool } from "core";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "core/tools/builtIn";
import { DEFAULT_TOOL_SETTING } from "../slices/uiSlice";
import { RootState } from "../store";

// Offered with web search on, in every mode, so the model can search and then
// read the pages it found
const WEB_SEARCH_TOOLS: string[] = [
  BuiltInToolNames.SearchWeb,
  BuiltInToolNames.FetchUrlContent,
];

// Offered in every mode: saving a memory changes nothing in the workspace
const MEMORY_TOOLS: string[] = [
  BuiltInToolNames.Memory,
  BuiltInToolNames.SearchPastChats,
];

export const selectActiveTools = createSelector(
  [
    (store: RootState) => store.session.mode,
    (store: RootState) => store.config.config.tools,
    (store: RootState) => store.ui.toolSettings,
    (store: RootState) => store.ui.toolGroupSettings,
    (store: RootState) => store.ui.webSearchMode,
  ],
  (mode, tools, policies, groupPolicies, webSearchMode): Tool[] => {
    const enabledTools = tools.filter((tool) => {
      const toolPolicy =
        policies[tool.function.name] ??
        tool.defaultToolPolicy ??
        DEFAULT_TOOL_SETTING;
      if (tool.function.name === BuiltInToolNames.SearchWeb) {
        return webSearchMode !== "off" && toolPolicy !== "disabled";
      }
      return (
        toolPolicy !== "disabled" && groupPolicies[tool.group] !== "exclude"
      );
    });

    const hasWebSearch = enabledTools.some(
      (tool) => tool.function.name === BuiltInToolNames.SearchWeb,
    );
    if (mode === "chat") {
      return enabledTools.filter(
        (tool) =>
          MEMORY_TOOLS.includes(tool.function.name) ||
          (hasWebSearch && WEB_SEARCH_TOOLS.includes(tool.function.name)),
      );
    }
    if (mode === "plan") {
      return enabledTools.filter(
        (t) =>
          t.group !== BUILT_IN_GROUP_NAME ||
          t.readonly ||
          MEMORY_TOOLS.includes(t.function.name),
      );
    }
    return enabledTools;
  },
);
