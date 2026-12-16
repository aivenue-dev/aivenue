import { expect, test } from "vitest";
import { BuiltInToolNames } from "./builtIn";
import { getConfigDependentToolDefinitions } from "./index";

const baseParams = {
  rules: [],
  enableExperimentalTools: false,
  isRemote: false,
  modelName: "",
  // No workspace and no files, so no skills or sub-agents are found
  ide: {
    getWorkspaceDirs: async () => [],
    fileExists: async () => false,
  } as any,
};

function hasSearchWeb(tools: { function: { name: string } }[]) {
  return tools.some(
    (tool) => tool.function.name === BuiltInToolNames.SearchWeb,
  );
}

test("search_web is offered only when a search backend is configured", async () => {
  expect(
    hasSearchWeb(await getConfigDependentToolDefinitions(baseParams)),
  ).toBe(false);
  expect(
    hasSearchWeb(
      await getConfigDependentToolDefinitions({
        ...baseParams,
        webSearch: { provider: "searxng", apiBase: "http://localhost:8080" },
      }),
    ),
  ).toBe(true);
});
