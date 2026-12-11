import fs from "fs";
import os from "os";
import path from "path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), "aivenue-perms-"));

vi.mock("../env.js", () => ({
  env: { aivenueHome: tmpHome },
}));

const {
  InvalidPermissionsYamlError,
  loadPermissionsYaml,
  PERMISSIONS_YAML_PATH,
} = await import("./permissionsYamlLoader.js");
const { resolvePermissionPrecedence } = await import("./precedenceResolver.js");
const { addPolicyToYaml } = await import("./policyWriter.js");

function writePolicy(content: string) {
  fs.writeFileSync(PERMISSIONS_YAML_PATH, content, "utf-8");
}

describe("permissions.yaml fails closed (#13461)", () => {
  beforeEach(() => {
    fs.rmSync(PERMISSIONS_YAML_PATH, { force: true });
  });

  afterEach(() => {
    fs.rmSync(PERMISSIONS_YAML_PATH, { force: true });
  });

  it("returns null when the file does not exist", () => {
    expect(loadPermissionsYaml()).toBeNull();
  });

  it("treats an empty file as an empty policy", () => {
    writePolicy("# only a comment\n");
    expect(loadPermissionsYaml()).toEqual({});
  });

  it.each([
    ["unparseable YAML", "ask:\n  - Bash\n bad: [\n"],
    ["an unknown key", "deny:\n  - Bash\n"],
    ["a scalar instead of a list", "ask: Bash\n"],
    ["non-string entries", "ask:\n  - 1\n"],
    ["a top-level list", "- Bash\n"],
  ])("throws for %s", (_label, content) => {
    writePolicy(content);
    expect(() => loadPermissionsYaml()).toThrow(InvalidPermissionsYamlError);
  });

  it("requires confirmation for every tool in headless mode when the file is invalid", () => {
    writePolicy("ask: Bash\n");
    const policies = resolvePermissionPrecedence({
      personalSettings: true,
      useDefaults: true,
      isHeadless: true,
    });

    // No permissive headless defaults ("Bash: allow", "*: allow") are reachable
    expect(policies).toEqual([{ tool: "*", permission: "ask" }]);
  });

  it("keeps command line flags ahead of the fail-closed rule", () => {
    writePolicy("ask: Bash\n");
    const policies = resolvePermissionPrecedence({
      commandLineFlags: { exclude: ["Bash"] },
      personalSettings: true,
      useDefaults: true,
      isHeadless: true,
    });

    expect(policies).toEqual([
      { tool: "Bash", permission: "exclude" },
      { tool: "*", permission: "ask" },
    ]);
  });

  it("still applies valid rules ahead of the defaults", () => {
    writePolicy("ask:\n  - Bash\n");
    const policies = resolvePermissionPrecedence({
      personalSettings: true,
      useDefaults: true,
      isHeadless: true,
    });

    expect(policies[0]).toEqual({ tool: "Bash", permission: "ask" });
  });

  it("does not overwrite an invalid file when adding a rule", async () => {
    const original = "ask: Bash\nexclude:\n  - Write\n";
    writePolicy(original);

    await expect(addPolicyToYaml("Read")).rejects.toThrow(
      InvalidPermissionsYamlError,
    );
    expect(fs.readFileSync(PERMISSIONS_YAML_PATH, "utf-8")).toBe(original);
  });
});
