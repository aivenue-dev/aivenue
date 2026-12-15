import type { ConfigYaml } from "@aivenue/config-yaml";

/**
 * What replaces codebase indexing (see docs/guides/codebase-documentation-awareness):
 * a rule describing the project, and MCP servers for docs and other repos
 */
export const CONTEXT_SOURCES = ["projectRule", "context7", "deepwiki"] as const;
export type ContextSource = (typeof CONTEXT_SOURCES)[number];

type McpServer = NonNullable<ConfigYaml["mcpServers"]>[number];

export const CONTEXT_MCP_SERVERS: Record<
  Exclude<ContextSource, "projectRule">,
  McpServer & { name: string }
> = {
  context7: {
    name: "Context7",
    type: "streamable-http",
    url: "https://mcp.context7.com/mcp",
  },
  deepwiki: {
    name: "DeepWiki",
    type: "streamable-http",
    url: "https://mcp.deepwiki.com/mcp",
  },
};

/** The workspace rule's path, relative to the workspace */
export const PROJECT_RULE_PATH = ".aivenue/rules/project.md";
