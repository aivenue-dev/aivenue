import { describe, expect, it, vi } from "vitest";

import { serviceContainer } from "../services/ServiceContainer.js";
import { SERVICE_NAMES } from "../services/types.js";
import { streamChatResponse } from "../stream/streamChatResponse.js";

import { executeSubAgent } from "./executor.js";

vi.mock("../stream/streamChatResponse.js", () => ({
  streamChatResponse: vi.fn(),
}));
vi.mock("../services/index.js", () => ({
  services: {},
}));

describe("executeSubAgent (#13289)", () => {
  it("runs the subagent under the main agent's tool permissions", async () => {
    const mainPermissions = {
      permissions: {
        policies: [
          { tool: "Bash", permission: "ask" },
          { tool: "Write", permission: "exclude" },
        ],
      },
      currentMode: "normal",
      isHeadless: false,
    };
    serviceContainer.set(SERVICE_NAMES.TOOL_PERMISSIONS, mainPermissions);

    let permissionsDuringRun: unknown;
    vi.mocked(streamChatResponse).mockImplementation(async () => {
      permissionsDuringRun = await serviceContainer.get(
        SERVICE_NAMES.TOOL_PERMISSIONS,
      );
      return "";
    });

    const result = await executeSubAgent({
      agent: { model: { name: "sub" }, llmApi: {} } as any,
      prompt: "do something",
      parentSessionId: "parent",
      abortController: new AbortController(),
    });

    expect(result.success).toBe(true);
    expect(permissionsDuringRun).toEqual(mainPermissions);
  });
});
