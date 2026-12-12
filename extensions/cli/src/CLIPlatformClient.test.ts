import * as fs from "node:fs";

import { FQSN, SecretType } from "@aivenue/config-yaml";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CLIPlatformClient } from "./CLIPlatformClient.js";

vi.mock("node:fs", () => ({
  existsSync: vi.fn(),
  readFileSync: vi.fn(),
}));

vi.mock("./env.js", () => ({
  env: {
    aivenueHome: "/home/user/.aivenue",
  },
}));

const fqsn = (secretName: string): FQSN => ({
  packageSlugs: [{ ownerSlug: "", packageSlug: "" }],
  secretName,
});

describe("CLIPlatformClient", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
  });

  it("returns empty array for empty input", async () => {
    expect(await new CLIPlatformClient().resolveFQSNs([])).toEqual([]);
  });

  it("resolves secrets from process.env first", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "from-process");
    vi.mocked(fs.existsSync).mockReturnValue(true);
    vi.mocked(fs.readFileSync).mockReturnValue("ANTHROPIC_API_KEY=from-file");

    const [result] = await new CLIPlatformClient().resolveFQSNs([
      fqsn("ANTHROPIC_API_KEY"),
    ]);

    expect(result).toMatchObject({
      found: true,
      value: "from-process",
      secretLocation: {
        secretType: SecretType.LocalEnv,
        secretName: "ANTHROPIC_API_KEY",
      },
    });
    expect(fs.readFileSync).not.toHaveBeenCalled();
  });

  it("reads ~/.aivenue/.env before workspace .env files", async () => {
    vi.mocked(fs.existsSync).mockReturnValue(true);
    vi.mocked(fs.readFileSync).mockImplementation((p) =>
      String(p).replace(/\\/g, "/").includes("/home/user/.aivenue")
        ? "OPENAI_API_KEY=global"
        : "OPENAI_API_KEY=workspace",
    );

    const [result] = await new CLIPlatformClient().resolveFQSNs([
      fqsn("OPENAI_API_KEY"),
    ]);

    expect(result).toMatchObject({ found: true, value: "global" });
  });

  it("falls back to the workspace .env", async () => {
    vi.mocked(fs.existsSync).mockImplementation(
      (p) => !String(p).replace(/\\/g, "/").includes("/home/user/.aivenue"),
    );
    vi.mocked(fs.readFileSync).mockReturnValue("XAI_API_KEY=workspace");

    const [result] = await new CLIPlatformClient().resolveFQSNs([
      fqsn("XAI_API_KEY"),
    ]);

    expect(result).toMatchObject({ found: true, value: "workspace" });
  });

  it("returns undefined for secrets not found anywhere", async () => {
    vi.mocked(fs.existsSync).mockReturnValue(false);

    const results = await new CLIPlatformClient().resolveFQSNs([
      fqsn("UNKNOWN_KEY"),
      {
        packageSlugs: [{ ownerSlug: "owner", packageSlug: "model" }],
        secretName: "ALSO_UNKNOWN",
      },
    ]);

    expect(results).toEqual([undefined, undefined]);
  });
});
