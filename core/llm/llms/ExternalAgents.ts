import { LLMOptions } from "../../index.js";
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
