import * as fs from "fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import * as path from "path";

import {
  AssistantUnrolled,
  PackageIdentifier,
  RegistryClient,
  unrollAssistant,
} from "@aivenue/config-yaml";
import chalk from "chalk";

import type { AuthConfig } from "./auth/workos.js";
import { CLIPlatformClient } from "./CLIPlatformClient.js";
import { env } from "./env.js";

export interface ConfigLoadResult {
  config: AssistantUnrolled;
  source: ConfigSource;
}

export type ConfigSource =
  | { type: "cli-flag"; path: string }
  | { type: "local-config-yaml" };

const DEFAULT_CONFIG_PATH = () => path.join(env.aivenueHome, "config.yaml");

/**
 * Loads the configuration from local files only: the --config path when
 * given, otherwise ~/.aivenue/config.yaml.
 */
export async function loadConfiguration(
  _authConfig: AuthConfig,
  cliConfigPath: string | undefined,
  injectBlocks: PackageIdentifier[],
  _isHeadless: boolean | undefined,
): Promise<ConfigLoadResult> {
  if (cliConfigPath) {
    if (!isFilePath(cliConfigPath)) {
      throw new Error(
        `"${cliConfigPath}" is not a config file path. Hub assistant slugs are no longer supported: pass the path to a config.yaml.`,
      );
    }
    const filePath = cliConfigPath.startsWith("file:")
      ? fileURLToPath(cliConfigPath)
      : cliConfigPath;
    return {
      config: await loadConfigYaml(filePath, injectBlocks),
      source: { type: "cli-flag", path: cliConfigPath },
    };
  }

  const defaultConfigPath = DEFAULT_CONFIG_PATH();
  if (!fs.existsSync(defaultConfigPath)) {
    throw new Error(
      `No config found. Create ${defaultConfigPath} with at least one model, or pass --config <path>.`,
    );
  }
  return {
    config: await loadConfigYaml(defaultConfigPath, injectBlocks),
    source: { type: "local-config-yaml" },
  };
}

/**
 * Loads a local YAML configuration file
 */
async function loadConfigYaml(
  filePath: string,
  injectBlocks: PackageIdentifier[],
): Promise<AssistantUnrolled> {
  const packageIdentifier: PackageIdentifier = {
    fileUri: filePath,
    uriType: "file",
  };
  const unrollResult = await unrollAssistant(
    packageIdentifier,
    new RegistryClient({ rootPath: dirname(filePath) }),
    {
      currentUserSlug: "",
      alwaysUseProxy: false,
      renderSecrets: true,
      platformClient: new CLIPlatformClient(),
      injectBlocks,
    },
  );

  const errorDetails = unrollResult.errors;
  if (!unrollResult.config) {
    throw new Error(`Failed to load config:\n${errorDetails}`);
  } else if (errorDetails?.length) {
    const warnings =
      errorDetails?.length > 1
        ? errorDetails.map((d) => `\n- ${d.message}`)
        : errorDetails[0].message;
    console.warn(chalk.dim(`Warning: ${warnings}`));
  }

  return unrollResult.config;
}

/**
 * Determines if a config path is a file path rather than a Hub slug
 */
function isFilePath(configPath: string): boolean {
  return (
    configPath.startsWith(".") ||
    configPath.startsWith("/") ||
    configPath.startsWith("~") ||
    configPath.startsWith("file:") ||
    // Windows absolute paths (C:\, D:\, etc.)
    /^[A-Za-z]:[/\\]/.test(configPath) ||
    // UNC paths (\\server\share)
    configPath.startsWith("\\\\") ||
    // Contains file extension
    configPath.includes(".yaml") ||
    configPath.includes(".yml") ||
    configPath.includes(".json")
  );
}
