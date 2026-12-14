import { randomBytes } from "node:crypto";
import http from "node:http";

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

import type { ContextItem } from "..";

/** A tool Aivenue lends an installed agent */
export interface AgentTool {
  name: string;
  description: string;
  inputSchema: { type: "object"; [key: string]: unknown };
  /** Agents such as Codex only run tools without asking when they are read-only */
  readOnly: boolean;
  run(args: Record<string, unknown>): Promise<string>;
}

/** The local MCP server's URL and the names of the tools it serves */
export interface AgentToolServer {
  url: string;
  tools: string[];
}

let currentTools: AgentTool[] = [];
let serverUrl: Promise<string> | undefined;

function createMcpServer(): Server {
  const server = new Server(
    { name: "aivenue", version: "1.0.0" },
    { capabilities: { tools: {} } },
  );
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: currentTools.map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
      annotations: tool.readOnly
        ? { readOnlyHint: true, openWorldHint: true }
        : { readOnlyHint: false, destructiveHint: false },
    })),
  }));
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const tool = currentTools.find((t) => t.name === request.params.name);
    if (!tool) {
      return {
        content: [
          { type: "text", text: `Unknown tool ${request.params.name}` },
        ],
        isError: true,
      };
    }
    try {
      const text = await tool.run(request.params.arguments ?? {});
      return { content: [{ type: "text", text }] };
    } catch (e: any) {
      return {
        content: [
          { type: "text", text: `${tool.name} failed: ${e?.message ?? e}` },
        ],
        isError: true,
      };
    }
  });
  return server;
}

async function startServer(): Promise<string> {
  // Only someone with the URL can use the tools, which spend the user's
  // search quota and write their memories
  const token = randomBytes(24).toString("hex");
  const path = `/${token}/mcp`;

  const httpServer = http.createServer(async (req, res) => {
    if (req.url !== path || req.method !== "POST") {
      res.writeHead(404).end();
      return;
    }
    // Stateless: a server and transport per request
    const server = createMcpServer();
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });
    res.on("close", () => {
      void transport.close();
      void server.close();
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res);
    } catch (e) {
      if (!res.headersSent) {
        res.writeHead(500).end();
      }
    }
  });
  // Don't keep the process alive just for this server
  httpServer.unref();

  await new Promise<void>((resolve, reject) => {
    httpServer.once("error", reject);
    httpServer.listen(0, "127.0.0.1", () => resolve());
  });
  const { port } = httpServer.address() as { port: number };
  return `http://127.0.0.1:${port}${path}`;
}

/**
 * Starts (once) a local MCP server that lends installed agents Aivenue's
 * tools, and returns its URL. Each call replaces the tools it serves, so
 * config changes take effect.
 */
export async function serveAgentTools(
  tools: AgentTool[],
): Promise<AgentToolServer> {
  currentTools = tools;
  serverUrl ??= startServer().catch((e) => {
    serverUrl = undefined;
    throw e;
  });
  return { url: await serverUrl, tools: tools.map((tool) => tool.name) };
}

/** search_web, backed by the user's search service */
export function webSearchAgentTool(
  search: (query: string) => Promise<ContextItem[]>,
): AgentTool {
  return {
    name: "search_web",
    description:
      "Search the web with the user's configured search service. Returns the top results with their URLs; fetch a page to read it in full.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "The search query" },
      },
      required: ["query"],
    },
    readOnly: true,
    run: async (args) => {
      if (typeof args.query !== "string") {
        throw new Error("Missing query");
      }
      const results = await search(args.query);
      return results.length
        ? results.map((result) => result.content).join("\n\n---\n\n")
        : "No results.";
    },
  };
}
