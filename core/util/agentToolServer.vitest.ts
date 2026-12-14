import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { fetch, Headers, Request, Response } from "undici";
import { beforeAll, expect, test } from "vitest";

import { serveAgentTools, webSearchAgentTool } from "./agentToolServer";

// The core test setup swaps in node-fetch; the MCP SDK needs Node's own
// fetch classes, which is what runs outside tests
beforeAll(() => {
  Object.assign(globalThis, { fetch, Headers, Request, Response });
});

test("serves the agent tools behind a secret path", async () => {
  const { url, tools: served } = await serveAgentTools([
    webSearchAgentTool(async (query) => [
      {
        name: "r",
        description: "https://e.com",
        content: `result for ${query}`,
      },
    ]),
    {
      name: "memory",
      description: "Saves a memory",
      inputSchema: { type: "object", properties: {} },
      readOnly: false,
      run: async () => {
        throw new Error("no workspace");
      },
    },
  ]);
  expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/[0-9a-f]{48}\/mcp$/);
  expect(served).toEqual(["search_web", "memory"]);

  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(new URL(url)));
  const { tools } = await client.listTools();
  expect(tools.map((tool) => tool.name)).toEqual(["search_web", "memory"]);
  expect(tools[0].annotations?.readOnlyHint).toBe(true);
  expect(tools[1].annotations?.readOnlyHint).toBe(false);

  const result = await client.callTool({
    name: "search_web",
    arguments: { query: "zorbix" },
  });
  expect(result.content).toEqual([{ type: "text", text: "result for zorbix" }]);

  const failed = await client.callTool({ name: "memory", arguments: {} });
  expect(failed.isError).toBe(true);
  expect(failed.content).toEqual([
    { type: "text", text: "memory failed: no workspace" },
  ]);
  await client.close();

  // Without the secret path there is nothing to reach
  const guessed = await fetch(new URL("/mcp", url), { method: "POST" });
  expect(guessed.status).toBe(404);
});
