import { describe, expect, it, vi } from "vitest";

import { checkToolPermissionApproval } from "./streamChatResponse.helpers.js";

const askPermissions = {
  policies: [{ tool: "Bash", permission: "ask" as const }],
};

const toolCall = {
  id: "call_1",
  name: "Bash",
  arguments: { command: "ls" },
  argumentsStr: '{"command":"ls"}',
  startNotified: false,
} as any;

describe("checkToolPermissionApproval", () => {
  it("doesn't call an unasked 'ask' tool a user denial", async () => {
    const result = await checkToolPermissionApproval(
      askPermissions,
      toolCall,
      { onContent: vi.fn() } as any,
      false,
    );
    expect(result).toEqual({ approved: false, denialReason: "no_prompt" });
  });

  it("still denies by policy in headless mode", async () => {
    const result = await checkToolPermissionApproval(
      askPermissions,
      toolCall,
      undefined,
      true,
    );
    expect(result).toEqual({ approved: false, denialReason: "policy" });
  });
});
