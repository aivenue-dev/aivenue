import type { ExternalAgentChatParams } from "@aivenue/openai-adapters";
import type { ChatCompletionCreateParams } from "openai/resources/index";

import { CompletionOptions, LLMOptions } from "../../index.js";
import { BaseLLM } from "../index.js";
import { LlmApiRequestType } from "../openaiTypeConverters.js";

/**
 * Coding agents the user installed and signed in to themselves. Each chat
 * turn runs the agent's own CLI in the workspace (see ExternalAgentApi in
 * @aivenue/openai-adapters), so Aivenue never handles their credentials.
 */
abstract class ExternalAgent extends BaseLLM {
  static defaultOptions: Partial<LLMOptions> = {
    model: "default",
    // The agent manages its own context, so don't trim the conversation
    contextLength: 1_000_000,
  };

  protected useOpenAIAdapterFor: (LlmApiRequestType | "*")[] = ["*"];

  supportsFim(): boolean {
    return false;
  }

  // The chat's web search mode, Aivenue's tools and the saved memories
  protected modifyChatBody(
    body: ChatCompletionCreateParams,
    options?: CompletionOptions,
  ): ChatCompletionCreateParams {
    const params: ExternalAgentChatParams = { ...body };
    if (options?.webSearch) {
      params.web_search = options.webSearch;
    }
    if (options?.aivenueToolServer) {
      params.aivenue_tools = options.aivenueToolServer;
    }
    if (options?.memoryPrompt) {
      params.memory_prompt = options.memoryPrompt;
    }
    return params;
  }
}

export class ClaudeCode extends ExternalAgent {
  static providerName = "claude-code";
}

export class Codex extends ExternalAgent {
  static providerName = "codex";
}

export class GrokBuild extends ExternalAgent {
  static providerName = "grok-build";
}

export class Antigravity extends ExternalAgent {
  static providerName = "antigravity";
}

// Uses its own sign-in, or a Mistral API key set as the model's apiKey
export class MistralVibe extends ExternalAgent {
  static providerName = "mistral-vibe";
}

export class OpenCode extends ExternalAgent {
  static providerName = "opencode";
}

export class Pi extends ExternalAgent {
  static providerName = "pi";
}

// Uses its own sign-in, or a Meta API key set as the model's apiKey
export class MuseCode extends ExternalAgent {
  static providerName = "muse-code";
}
