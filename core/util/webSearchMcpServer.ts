import { randomBytes } from "node:crypto";
import http from "node:http";

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

import type { ContextItem } from "..";

type Search = (query: string) => Promise<ContextItem[]>;

const WEB_SEARCH_MCP_TOOL_NAME = "search_web";

let currentSearch: Search | undefined;
let serverUrl: Promise<string> | undefined;

function createMcpServer(): Server {
  const server = new Server(
    { name: "aivenue-web-search", version: "1.0.0" },
    { capabilities: { tools: {} } },
  );
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
      {
        name: WEB_SEARCH_MCP_TOOL_NAME,
        description:
          "Search the web with the user's configured search service. Returns the top results with their URLs; fetch a page to read it in full.",
        inputSchema: {
          type: "object",
          properties: {
            query: { type: "string", description: "The search query" },
          },
          required: ["query"],
        },
        annotations: { readOnlyHint: true, openWorldHint: true },
      },
    ],
  }));
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const query = request.params.arguments?.query;
    if (
      request.params.name !== WEB_SEARCH_MCP_TOOL_NAME ||
      typeof query !== "string"
    ) {
      return {
        content: [{ type: "text", text: "Unknown tool or missing query" }],
        isError: true,
      };
    }
    try {
      const results = await currentSearch!(query);
      const text = results.length
        ? results.map((result) => result.content).join("\n\n---\n\n")
        : "No results.";
      return { content: [{ type: "text", text }] };
    } catch (e: any) {
      return {
        content: [{ type: "text", text: `Search failed: ${e?.message ?? e}` }],
        isError: true,
      };
    }
  });
  return server;
}

async function startServer(): Promise<string> {
  // Only someone with the URL can search, and spend the user's search quota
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
 * Starts (once) a local MCP server that gives installed agents a search_web
 * tool backed by the user's search service, and returns its URL. Each call
 * updates the search it uses, so config changes take effect.
 */
export function getWebSearchMcpUrl(search: Search): Promise<string> {
  currentSearch = search;
  serverUrl ??= startServer().catch((e) => {
    serverUrl = undefined;
    throw e;
  });
  return serverUrl;
}
