import * as fs from "fs";
import * as path from "path";

import { findInstalledExternalAgents } from "@aivenue/openai-adapters";
import chalk from "chalk";
import { setConfigFilePermissions } from "core/util/paths.js";

import type { AuthConfig } from "./auth/workos.js";
import { loadConfiguration } from "./configLoader.js";
import { env } from "./env.js";
import {
  getApiKeyValidationError,
  isValidAnthropicApiKey,
} from "./util/apiKeyValidation.js";
import { question } from "./util/prompt.js";
import {
  addExternalAgentModelToYaml,
  updateAnthropicModelInYaml,
} from "./util/yamlConfigUpdater.js";

const CONFIG_PATH = path.join(env.aivenueHome, "config.yaml");

/**
 * Written to config.yaml when the key comes from the environment, so the raw
 * key is never persisted to disk. It is resolved from process.env at load time.
 */
export const ANTHROPIC_API_KEY_SECRET_REF = "${{ secrets.ANTHROPIC_API_KEY }}";

export async function checkHasAcceptableModel(
  configPath: string,
): Promise<boolean> {
  try {
    if (!fs.existsSync(configPath)) {
      return false;
    }

    const content = fs.readFileSync(configPath, "utf8");
    return content.includes("claude");
  } catch {
    return false;
  }
}

function updateConfigFile(update: (content: string) => string): void {
  const configDir = path.dirname(CONFIG_PATH);

  if (!fs.existsSync(configDir)) {
    fs.mkdirSync(configDir, { recursive: true });
  }

  const existingContent = fs.existsSync(CONFIG_PATH)
    ? fs.readFileSync(CONFIG_PATH, "utf8")
    : "";

  fs.writeFileSync(CONFIG_PATH, update(existingContent));
  setConfigFilePermissions(CONFIG_PATH);
}

export async function createOrUpdateConfig(apiKey: string): Promise<void> {
  updateConfigFile((content) => updateAnthropicModelInYaml(content, apiKey));
}

/**
 * Offers the coding agents found on the PATH (Claude Code, Codex, ...).
 * Returns true if the user picked one and it was added to the config.
 */
async function offerInstalledAgent(): Promise<boolean> {
  const agents = findInstalledExternalAgents();
  if (agents.length === 0) {
    return false;
  }

  console.log(chalk.yellow("To get started, choose a model:"));
  agents.forEach(({ displayName }, index) => {
    console.log(
      `  ${index + 1}. ${displayName} ${chalk.gray("(installed, uses your own login)")}`,
    );
  });
  console.log(`  ${agents.length + 1}. Anthropic API key`);

  const answer = (await question(chalk.white("\nChoice [1]: "))).trim();
  const choice = answer === "" ? 1 : Number(answer);
  const agent = agents[choice - 1];
  if (!agent) {
    if (choice === agents.length + 1) {
      return false;
    }
    throw new Error(`Choose a number from 1 to ${agents.length + 1}`);
  }

  updateConfigFile((content) =>
    addExternalAgentModelToYaml(content, agent.provider, agent.displayName),
  );
  console.log(
    chalk.green(
      `✓ ${agent.displayName} added to ${CONFIG_PATH}. Aivenue runs it with your own login; it must be signed in.`,
    ),
  );
  return true;
}

export async function runOnboardingFlow(
  configPath: string | undefined,
): Promise<boolean> {
  // Step 1: Check if --config flag is provided
  if (configPath !== undefined) {
    return false;
  }

  // Step 2: Check for AIVENUE_USE_BEDROCK environment variable first (before test env check)
  if (process.env.AIVENUE_USE_BEDROCK === "1") {
    console.log(
      chalk.blue("✓ Using AWS Bedrock (AIVENUE_USE_BEDROCK detected)"),
    );
    return true;
  }

  // Step 3: Check if we're in a test/CI environment - if so, skip interactive prompts
  const isTestEnv =
    process.env.NODE_ENV === "test" ||
    process.env.CI === "true" ||
    process.env.VITEST === "true" ||
    process.env.GITHUB_ACTIONS === "true" ||
    !process.stdin.isTTY;

  if (isTestEnv) {
    // In test/CI environment, check for ANTHROPIC_API_KEY first
    if (process.env.ANTHROPIC_API_KEY) {
      console.log(chalk.blue("✓ Using ANTHROPIC_API_KEY from environment"));
      await createOrUpdateConfig(ANTHROPIC_API_KEY_SECRET_REF);
      console.log(chalk.gray(`  Config saved to: ${CONFIG_PATH}`));
      return false;
    }

    // Otherwise return a minimal working configuration
    return false;
  }

  // Step 4: Offer an installed coding agent, which needs no API key
  if (await offerInstalledAgent()) {
    return true;
  }

  // Step 5: Prompt for API key
  console.log(chalk.yellow("To get started, enter your Anthropic API key."));

  const apiKey = await question(
    chalk.white("\nEnter your Anthropic API key: "),
  );

  if (!isValidAnthropicApiKey(apiKey)) {
    throw new Error(getApiKeyValidationError(apiKey));
  }

  await createOrUpdateConfig(apiKey);
  console.log(
    chalk.green(`✓ Config file updated successfully at ${CONFIG_PATH}`),
  );

  return true;
}

export async function isFirstTime(): Promise<boolean> {
  return !fs.existsSync(path.join(env.aivenueHome, ".onboarding_complete"));
}

export async function markOnboardingComplete(): Promise<void> {
  const flagPath = path.join(env.aivenueHome, ".onboarding_complete");
  const flagDir = path.dirname(flagPath);

  if (!fs.existsSync(flagDir)) {
    fs.mkdirSync(flagDir, { recursive: true });
  }

  fs.writeFileSync(flagPath, new Date().toISOString());
}

export async function initializeWithOnboarding(
  authConfig: AuthConfig,
  configPath: string | undefined,
) {
  const firstTime = await isFirstTime();

  if (configPath !== undefined) {
    // throw an early error is configPath is invalid or has errors
    try {
      await loadConfiguration(authConfig, configPath, [], false);
    } catch (errorMessage) {
      throw new Error(
        `Failed to load config from "${configPath}": ${errorMessage}`,
      );
    }
  }

  // Without a config there is nothing to run: onboard even if done before
  if (!firstTime && fs.existsSync(CONFIG_PATH)) return;

  const wasOnboarded = await runOnboardingFlow(configPath);
  if (wasOnboarded) {
    await markOnboardingComplete();
  }
}
