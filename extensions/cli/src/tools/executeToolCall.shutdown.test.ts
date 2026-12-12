import { describe, expect, it, vi } from "vitest";

import { markShuttingDown } from "../util/shutdownState.js";

import { executeToolCall } from "./index.js";

// upstream Continue issue 12701: after Ctrl+C a tool call that was still
// streaming in could run while the CLI cleaned up before exiting.
describe("executeToolCall during shutdown", () => {
  it("does not run the tool once the CLI is shutting down", async () => {
    const run = vi.fn().mockResolvedValue("ran");
    markShuttingDown();

    await expect(
      executeToolCall({
        id: "call_1",
        name: "Bash",
        arguments: { command: "touch marker" },
        argumentsStr: '{"command":"touch marker"}',
        startNotified: false,
        tool: { name: "Bash", run } as any,
      } as any),
    ).rejects.toThrow(/shutting down/);
    expect(run).not.toHaveBeenCalled();
  });
});
