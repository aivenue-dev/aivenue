import fs from "fs";
import path from "path";

import YAML from "yaml";

import { env } from "../env.js";
import { logger } from "../util/logger.js";

import { PermissionPolicy, ToolPermissionPolicy } from "./types.js";

export const PERMISSIONS_YAML_PATH = path.resolve(
  path.join(env.aivenueHome, "permissions.yaml"),
);

export interface PermissionsYamlConfig {
  allow?: string[];
  ask?: string[];
  exclude?: string[];
}

/**
 * Thrown when permissions.yaml exists but cannot be read or parsed.
 * Callers must fail closed: an unreadable policy file is not the same as
 * having no policy file.
 */
export class InvalidPermissionsYamlError extends Error {
  constructor(reason: string) {
    super(`Invalid ${PERMISSIONS_YAML_PATH}: ${reason}`);
    this.name = "InvalidPermissionsYamlError";
  }
}

const VALID_KEYS = ["allow", "ask", "exclude"] as const;

/**
 * Loads permissions from ~/.aivenue/permissions.yaml
 * Returns null if the file doesn't exist.
 * Throws InvalidPermissionsYamlError if it exists but can't be read or parsed.
 */
export function loadPermissionsYaml(): PermissionsYamlConfig | null {
  if (!fs.existsSync(PERMISSIONS_YAML_PATH)) {
    logger.debug("Permissions YAML file does not exist", {
      path: PERMISSIONS_YAML_PATH,
    });
    return null;
  }

  let parsed: unknown;
  try {
    parsed = YAML.parse(fs.readFileSync(PERMISSIONS_YAML_PATH, "utf-8"));
  } catch (error) {
    throw new InvalidPermissionsYamlError(
      error instanceof Error ? error.message : String(error),
    );
  }

  // An empty file (or one with only comments) is an empty policy
  if (parsed === null || parsed === undefined) {
    return {};
  }

  if (typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new InvalidPermissionsYamlError(
      "expected a mapping with allow/ask/exclude keys",
    );
  }

  for (const [key, value] of Object.entries(parsed)) {
    if (!(VALID_KEYS as readonly string[]).includes(key)) {
      throw new InvalidPermissionsYamlError(
        `unknown key "${key}" (expected one of ${VALID_KEYS.join(", ")})`,
      );
    }
    const isStringList =
      value === null ||
      (Array.isArray(value) && value.every((v) => typeof v === "string"));
    if (!isStringList) {
      throw new InvalidPermissionsYamlError(
        `"${key}" must be a list of strings`,
      );
    }
  }

  const config = parsed as PermissionsYamlConfig;
  logger.debug("Loaded permissions from YAML", {
    allow: config.allow?.length || 0,
    ask: config.ask?.length || 0,
    exclude: config.exclude?.length || 0,
  });
  return config;
}

/**
 * Parses a pattern string into a ToolPermissionPolicy
 * Supports formats like:
 * - "Write" -> { tool: "Write", permission }
 * - "Write(pattern)" -> { tool: "Write", permission, argumentMatches: { file_path: "pattern" } }
 * - "Bash(npm install)" -> { tool: "Bash", permission, argumentMatches: { command: "npm install" } }
 */
export function parseToolPattern(
  pattern: string,
  permission: PermissionPolicy,
): ToolPermissionPolicy {
  const match = pattern.match(/^([^(]+)(?:\(([^)]*)\))?$/);
  if (!match) {
    throw new Error(`Invalid tool pattern: ${pattern}`);
  }

  const [, toolName, args] = match;
  const normalizedName = toolName.trim();

  const policy: ToolPermissionPolicy = {
    tool: normalizedName,
    permission,
  };

  if (args) {
    const trimmedArgs = args.trim();
    if (trimmedArgs) {
      // Map tool names to their primary argument parameter
      const toolArgMappings: Record<string, string> = {
        Write: "file_path",
        Edit: "file_path",
        Read: "file_path",
        List: "path",
        Search: "query",
        Bash: "command",
        Fetch: "url",
        Diff: "file_path",
      };

      const argKey = toolArgMappings[normalizedName] || "pattern";
      policy.argumentMatches = {
        [argKey]: trimmedArgs,
      };
    }
  }

  return policy;
}

/**
 * Converts permissions YAML config to ToolPermissionPolicy array
 */
export function yamlConfigToPolicies(
  config: PermissionsYamlConfig,
): ToolPermissionPolicy[] {
  const policies: ToolPermissionPolicy[] = [];

  // Order matters: more restrictive policies first
  if (config.exclude) {
    for (const pattern of config.exclude) {
      policies.push(parseToolPattern(pattern, "exclude"));
    }
  }

  if (config.ask) {
    for (const pattern of config.ask) {
      policies.push(parseToolPattern(pattern, "ask"));
    }
  }

  if (config.allow) {
    for (const pattern of config.allow) {
      policies.push(parseToolPattern(pattern, "allow"));
    }
  }

  return policies;
}

/**
 * Creates the permissions.yaml file with default content if it doesn't exist
 */
export async function ensurePermissionsYamlExists(): Promise<void> {
  const dir = path.dirname(PERMISSIONS_YAML_PATH);

  // Ensure directory exists
  if (!fs.existsSync(dir)) {
    await fs.promises.mkdir(dir, { recursive: true });
  }

  // Create file if it doesn't exist
  if (!fs.existsSync(PERMISSIONS_YAML_PATH)) {
    const defaultContent = `# aivenue tool permissions

# Tools that are automatically allowed without prompting
allow: []

# Tools that require user confirmation before execution
ask: []

# Tools that are completely excluded (model won't know they exist)
exclude: []
`;

    await fs.promises.writeFile(PERMISSIONS_YAML_PATH, defaultContent, "utf-8");
    logger.info("Created default permissions.yaml", {
      path: PERMISSIONS_YAML_PATH,
    });
  }
}
