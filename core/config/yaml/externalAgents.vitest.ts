import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { LLMLogger } from "../../llm/logger.js";
import { testIde } from "../../test/fixtures.js";
import {
  setUpTestDir,
  tearDownTestDir,
  TEST_DIR_PATH,
} from "../../test/testDir.js";
import { configYamlToAivenueConfig } from "./loadYaml.js";

describe("external agent models", () => {
  beforeAll(setUpTestDir);
  afterAll(tearDownTestDir);

  async function load(models: any[]) {
    const { config } = await configYamlToAivenueConfig({
      unrolledAssistant: { name: "Test", version: "1.0.0", models },
      ide: testIde,
      ideInfo: await testIde.getIdeInfo(),
      uniqueId: "test",
      llmLogger: new LLMLogger(),
    });
    return config;
  }

  it("default to the chat role and run in the workspace folder", async () => {
    const config = await load([
      { name: "Claude Code", provider: "claude-code", model: "default" },
    ]);

    expect(config.modelsByRole.chat.map((m) => m.providerName)).toEqual([
      "claude-code",
    ]);
    expect(config.modelsByRole.edit).toEqual([]);
    expect(config.modelsByRole.apply).toEqual([]);
    expect((config.modelsByRole.chat[0] as any)._llmOptions.env).toEqual({
      cwd: TEST_DIR_PATH,
    });
  });

  it("keep a folder set in the config", async () => {
    const config = await load([
      {
        name: "Codex",
        provider: "codex",
        model: "default",
        env: { cwd: "/somewhere/else", approval: "read-only" },
      },
    ]);

    expect((config.modelsByRole.chat[0] as any)._llmOptions.env).toEqual({
      cwd: "/somewhere/else",
      approval: "read-only",
    });
  });
});
