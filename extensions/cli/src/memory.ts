import { isExternalAgentProvider } from "@aivenue/openai-adapters";
import {
  buildMemoryPrompt,
  listMemories,
  memoryAgentTools,
} from "core/util/memory.js";

import { SERVICE_NAMES, serviceContainer } from "./services/index.js";
import type { ConfigServiceState } from "./services/types.js";

/**
 * Memory shared with the IDE extensions (see core/util/memory): saved notes in
 * ~/.aivenue/memory and .aivenue/memory, and a search over past chats
 */
const state = { disabledByFlag: false };

/** --no-memory */
export function disableMemory() {
  state.disabledByFlag = true;
}

/** On unless --no-memory or `memory: false` in config.yaml */
export async function isMemoryEnabled(): Promise<boolean> {
  if (state.disabledByFlag) {
    return false;
  }
  try {
    const configState = await serviceContainer.get<ConfigServiceState>(
      SERVICE_NAMES.CONFIG,
    );
    return configState.config?.memory !== false;
  } catch {
    return true;
  }
}

/** Memories are saved for the folder the CLI runs in */
export function memoryWorkspaceDir(): string {
  return process.cwd();
}

/** Adds the saved memories to the system message (installed agents get them in the request) */
export async function withMemory(
  systemMessage: string,
  provider: string,
): Promise<string> {
  if (isExternalAgentProvider(provider) || !(await isMemoryEnabled())) {
    return systemMessage;
  }
  return `${systemMessage}\n\n${buildMemoryPrompt(listMemories(memoryWorkspaceDir()))}`;
}

/** The memory tools and saved memories for an installed agent */
export async function agentMemory() {
  if (!(await isMemoryEnabled())) {
    return undefined;
  }
  const workspaceDir = memoryWorkspaceDir();
  return {
    tools: memoryAgentTools(workspaceDir),
    prompt: buildMemoryPrompt(listMemories(workspaceDir)),
  };
}
