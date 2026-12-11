import { getDefaultToolPolicies } from "./defaultPolicies.js";
import { logger } from "../util/logger.js";

import {
  InvalidPermissionsYamlError,
  loadPermissionsYaml,
  yamlConfigToPolicies,
} from "./permissionsYamlLoader.js";
import { type ToolPermissionPolicy } from "./types.js";

export interface PermissionSources {
  /** Command line flags - highest precedence */
  commandLineFlags?: {
    allow?: string[];
    ask?: string[];
    exclude?: string[];
  };
  /** ~/.aivenue/permissions.yaml - third precedence */
  personalSettings?: boolean; // Whether to load from permissions.yaml
  /** Default policies - lowest precedence */
  isHeadless?: boolean;
  useDefaults?: boolean;
}

/**
 * Resolves permission policies from all sources according to precedence rules.
 * This function implements the clean precedence logic from the specification:
 *
 * 1. Command line flags (highest)
 * 2. Permissions in config.yaml (when implemented)
 * 3. Permissions in ~/.aivenue/permissions.yaml
 * 4. Default policies (lowest)
 *
 * Earlier sources completely override later ones on a per-tool basis.
 */
export function resolvePermissionPrecedence(
  sources: PermissionSources,
): ToolPermissionPolicy[] {
  const policies: ToolPermissionPolicy[] = [];

  // Layer 1: Command line flags (highest precedence)
  if (sources.commandLineFlags) {
    const cliPolicies = commandLineFlagsToPolicies(sources.commandLineFlags);
    policies.push(...cliPolicies);
  }

  // Layer 2: Personal settings from ~/.aivenue/permissions.yaml
  if (sources.personalSettings !== false) {
    try {
      const yamlConfig = loadPermissionsYaml();
      if (yamlConfig) {
        policies.push(...yamlConfigToPolicies(yamlConfig));
      }
    } catch (error) {
      if (!(error instanceof InvalidPermissionsYamlError)) {
        throw error;
      }
      // Fail closed: the user's rules can't be read, so require confirmation
      // for every tool rather than falling through to the (possibly
      // permissive) defaults. In headless mode "ask" means "deny".
      logger.error(
        "Could not load permissions.yaml; every tool now requires confirmation until it is fixed",
        error,
      );
      policies.push({ tool: "*", permission: "ask" });
      return policies;
    }
  }

  // Layer 3: Default policies (lowest precedence)
  if (sources.useDefaults !== false) {
    const defaultPolicies = getDefaultToolPolicies(sources.isHeadless);
    policies.push(...defaultPolicies);
  }

  return policies;
}

/**
 * Converts command line flags to policies
 */
function commandLineFlagsToPolicies(flags: {
  allow?: string[];
  ask?: string[];
  exclude?: string[];
}): ToolPermissionPolicy[] {
  const policies: ToolPermissionPolicy[] = [];

  // Order matters for CLI flags too
  if (flags.exclude) {
    for (const tool of flags.exclude) {
      const normalizedName = tool;
      policies.push({ tool: normalizedName, permission: "exclude" });
    }
  }

  if (flags.ask) {
    for (const tool of flags.ask) {
      const normalizedName = tool;
      policies.push({ tool: normalizedName, permission: "ask" });
    }
  }

  if (flags.allow) {
    for (const tool of flags.allow) {
      const normalizedName = tool;
      policies.push({ tool: normalizedName, permission: "allow" });
    }
  }

  return policies;
}
