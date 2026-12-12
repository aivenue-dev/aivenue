import * as fs from "node:fs";
import * as path from "node:path";

/**
 * Writes a minimal ~/.aivenue/config.yaml (in the per-worker test global dir)
 * so services that need a local config can initialize.
 */
export function writeLocalTestConfig(): string {
  const dir = process.env.AIVENUE_GLOBAL_DIR;
  if (!dir) {
    throw new Error("AIVENUE_GLOBAL_DIR is not set for tests");
  }
  const configPath = path.join(dir, "config.yaml");
  fs.writeFileSync(
    configPath,
    [
      "name: Test",
      "version: 0.0.1",
      "schema: v1",
      "models:",
      "  - name: Test Model",
      "    provider: openai",
      "    model: gpt-4o",
      "    apiKey: test-key",
      "",
    ].join("\n"),
  );
  return configPath;
}
