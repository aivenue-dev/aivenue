import { ConfigYaml, createRuleMarkdown } from "@aivenue/config-yaml";
import * as YAML from "yaml";
import { IDE } from "../..";
import { getAivenueGlobalPath } from "../../util/paths";
import { localPathToUri } from "../../util/pathToUri";
import { joinPathsToUri } from "../../util/uri";
import {
  CONTEXT_MCP_SERVERS,
  ContextSource,
  PROJECT_RULE_PATH,
} from "./contextSourceInfo";

const PROJECT_RULE = createRuleMarkdown(
  "Project overview",
  `# Project overview

What this project is and who uses it, in a sentence or two.

## Layout

- \`src/\`: what lives here

## Conventions

- How code here is written, tested and reviewed`,
  {
    description: "What the project is, how it's laid out and its conventions",
    alwaysApply: true,
  },
);

/**
 * Adds a context source. MCP servers go in ~/.aivenue/mcpServers, for every
 * workspace; the project rule goes in the first workspace folder, and opens
 * for editing. An existing file is left as it is.
 */
export async function addContextSource(
  ide: IDE,
  source: ContextSource,
): Promise<void> {
  if (source === "projectRule") {
    const workspaceDirs = await ide.getWorkspaceDirs();
    if (workspaceDirs.length === 0) {
      throw new Error("Open a folder to add a rule for its project.");
    }
    const fileUri = joinPathsToUri(workspaceDirs[0], PROJECT_RULE_PATH);
    if (!(await ide.fileExists(fileUri))) {
      await ide.writeFile(fileUri, PROJECT_RULE);
    }
    await ide.openFile(fileUri);
    return;
  }

  const server = CONTEXT_MCP_SERVERS[source];
  const fileUri = joinPathsToUri(
    localPathToUri(getAivenueGlobalPath()),
    "mcpServers",
    `${source}.yaml`,
  );
  if (await ide.fileExists(fileUri)) {
    return;
  }
  const block: ConfigYaml = {
    name: server.name,
    version: "0.0.1",
    schema: "v1",
    mcpServers: [server],
  };
  await ide.writeFile(fileUri, YAML.stringify(block));
}
