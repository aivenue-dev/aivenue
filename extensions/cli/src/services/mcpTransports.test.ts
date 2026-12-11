import { describe, expect, it, vi } from "vitest";

const transportOptions = vi.hoisted(() => [] as any[]);

vi.mock("@modelcontextprotocol/sdk/client/stdio.js", () => ({
  StdioClientTransport: vi.fn().mockImplementation((options: any) => {
    transportOptions.push(options);
    return { stderr: null };
  }),
}));

import { constructStdioTransport } from "./mcpTransports.js";

// upstream Continue issue 13506: stdio MCP servers received every variable
// of the CLI's environment, including unrelated secrets.
describe("constructStdioTransport", () => {
  it("passes only the server's own env", () => {
    process.env.FAKE_AWS_SECRET_ACCESS_KEY = "secret";
    try {
      const serverConfig = {
        name: "test",
        command: "node",
        env: { API_TOKEN: "token" },
      };
      constructStdioTransport(serverConfig as any, { warnings: [] } as any);

      const { env } = transportOptions.at(-1);
      expect(env).toEqual({ API_TOKEN: "token" });
      expect(serverConfig.env).toEqual({ API_TOKEN: "token" });
    } finally {
      delete process.env.FAKE_AWS_SECRET_ACCESS_KEY;
    }
  });

  it("leaves env unset so the SDK uses its default set", () => {
    constructStdioTransport(
      { name: "test", command: "node" } as any,
      { warnings: [] } as any,
    );
    expect(transportOptions.at(-1).env).toBeUndefined();
  });
});
