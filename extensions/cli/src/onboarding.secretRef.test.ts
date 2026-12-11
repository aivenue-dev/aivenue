import fs from "fs";
import os from "os";
import path from "path";

import { RegistryClient, unrollAssistant } from "@aivenue/config-yaml";
import { afterEach, describe, expect, it, vi } from "vitest";

const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), "aivenue-onboarding-"));

vi.mock("./env.js", () => ({
  env: { aivenueHome: tmpHome },
}));

const { ANTHROPIC_API_KEY_SECRET_REF, createOrUpdateConfig } = await import(
  "./onboarding.js"
);
const { CLIPlatformClient } = await import("./CLIPlatformClient.js");

const CONFIG_PATH = path.join(tmpHome, "config.yaml");

describe("ANTHROPIC_API_KEY from the environment (#13528)", () => {
  const originalKey = process.env.ANTHROPIC_API_KEY;

  afterEach(() => {
    process.env.ANTHROPIC_API_KEY = originalKey;
    fs.rmSync(CONFIG_PATH, { force: true });
  });

  it("writes a secret reference instead of the raw key", async () => {
    process.env.ANTHROPIC_API_KEY = "sk-ant-test-plaintext-key";

    await createOrUpdateConfig(ANTHROPIC_API_KEY_SECRET_REF);

    const content = fs.readFileSync(CONFIG_PATH, "utf8");
    expect(content).not.toContain("sk-ant-test-plaintext-key");
    expect(content).toContain("${{ secrets.ANTHROPIC_API_KEY }}");
  });

  it("resolves the reference from the environment when the config loads", async () => {
    process.env.ANTHROPIC_API_KEY = "sk-ant-test-plaintext-key";
    await createOrUpdateConfig(ANTHROPIC_API_KEY_SECRET_REF);

    const result = await unrollAssistant(
      { uriType: "file", fileUri: `file://${CONFIG_PATH}` },
      new RegistryClient({ rootPath: tmpHome }),
      {
        currentUserSlug: "",
        alwaysUseProxy: false,
        renderSecrets: true,
        platformClient: new CLIPlatformClient(null, {} as any),
      },
    );

    const apiKeys = result.config?.models?.map((m: any) => m?.apiKey);
    expect(apiKeys?.length).toBeGreaterThan(0);
    expect(apiKeys?.every((k) => k === "sk-ant-test-plaintext-key")).toBe(true);
  });
});
