import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { fetch, Headers, Request, Response } from "undici";
import { beforeAll, expect, test } from "vitest";

import { getWebSearchMcpUrl } from "./webSearchMcpServer";

// The core test setup swaps in node-fetch; the MCP SDK needs Node's own
// fetch classes, which is what runs outside tests
beforeAll(() => {
  Object.assign(globalThis, { fetch, Headers, Request, Response });
});

test("serves search_web from the configured search, behind a secret path", async () => {
  const url = await getWebSearchMcpUrl(async (query) => [
    { name: "r", description: "https://e.com", content: `result for ${query}` },
  ]);
  expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/[0-9a-f]{48}\/mcp$/);

  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(new URL(url)));
  const { tools } = await client.listTools();
  expect(tools.map((tool) => tool.name)).toEqual(["search_web"]);

  const result = await client.callTool({
    name: "search_web",
    arguments: { query: "zorbix" },
  });
  expect(result.content).toEqual([{ type: "text", text: "result for zorbix" }]);
  await client.close();

  // Without the secret path there is nothing to reach
  const guessed = await fetch(new URL("/mcp", url), { method: "POST" });
  expect(guessed.status).toBe(404);
});
