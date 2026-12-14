import { fetchwithRequestOptions } from "@aivenue/fetch";
import { isExternalAgentProvider } from "@aivenue/openai-adapters";
import {
  AivenueConfig,
  ChatMessage,
  IDE,
  LLMFullCompletionOptions,
  PromptLog,
} from "..";
import { ConfigHandler } from "../config/ConfigHandler";
import { FromCoreProtocol, ToCoreProtocol } from "../protocol";
import { IMessenger, Message } from "../protocol/messenger";

import { TTS } from "../util/tts";
import {
  AgentTool,
  serveAgentTools,
  webSearchAgentTool,
} from "../util/agentToolServer";
import {
  buildMemoryPrompt,
  listMemories,
  memoryAgentTools,
} from "../util/memory";
import { searchWeb, WEB_SEARCH_NOT_CONFIGURED } from "../util/webSearch";

/**
 * Installed agents run their own loop without Aivenue's system prompt or
 * tools, so they get the saved memories in their prompt and Aivenue's tools
 * (memory, and search with the user's search service) from a local MCP server
 */
async function withAgentTools(
  completionOptions: LLMFullCompletionOptions,
  config: AivenueConfig,
  configHandler: ConfigHandler,
  ide: IDE,
): Promise<LLMFullCompletionOptions> {
  const tools: AgentTool[] = [];
  const options = { ...completionOptions };

  if (
    options.webSearchSource === "aivenue" &&
    options.webSearch &&
    options.webSearch !== "off"
  ) {
    const webSearchConfig = config.webSearch;
    if (!webSearchConfig) {
      throw new Error(WEB_SEARCH_NOT_CONFIGURED);
    }
    tools.push(
      webSearchAgentTool((query) =>
        searchWeb(webSearchConfig, query, (url, init) =>
          fetchwithRequestOptions(url, init, config.requestOptions),
        ),
      ),
    );
  }

  if (config.memory !== false) {
    const [workspaceDir] = await ide.getWorkspaceDirs();
    tools.push(
      ...memoryAgentTools(workspaceDir, () => {
        void configHandler.reloadConfig("Memory updated");
      }),
    );
    options.memoryPrompt = buildMemoryPrompt(listMemories(workspaceDir));
  }

  if (tools.length) {
    options.aivenueToolServer = await serveAgentTools(tools);
  }
  return options;
}

export async function* llmStreamChat(
  configHandler: ConfigHandler,
  abortController: AbortController,
  msg: Message<ToCoreProtocol["llm/streamChat"][0]>,
  ide: IDE,
  messenger: IMessenger<ToCoreProtocol, FromCoreProtocol>,
): AsyncGenerator<ChatMessage, PromptLog> {
  const { config } = await configHandler.loadConfig();
  if (!config) {
    throw new Error("Config not loaded");
  }

  // Stop TTS on new StreamChat
  if (config.experimental?.readResponseTTS) {
    void TTS.kill();
  }

  const {
    legacySlashCommandData,
    completionOptions,
    messages,
    messageOptions,
  } = msg.data;

  const model = config.selectedModelByRole.chat;

  if (!model) {
    throw new Error("No chat model selected");
  }

  // Log to return in case of error
  const errorPromptLog = {
    modelTitle: model?.title ?? model?.model,
    modelProvider: model?.underlyingProviderName ?? "unknown",
    completion: "",
    prompt: "",
    completionOptions: {
      ...msg.data.completionOptions,
      model: model?.model,
    },
  };

  try {
    if (legacySlashCommandData) {
      const { command, contextItems, historyIndex, input, selectedCode } =
        legacySlashCommandData;
      const slashCommand = config.slashCommands?.find(
        (sc) => sc.name === command.name,
      );
      if (!slashCommand) {
        throw new Error(`Unknown slash command ${command.name}`);
      }
      if (!slashCommand.run) {
        console.error(
          `Slash command ${command.name} (${command.source}) has no run function`,
        );
        throw new Error(`Slash command not found`);
      }

      const gen = slashCommand.run({
        input,
        history: messages,
        llm: model,
        contextItems,
        params: command.params,
        ide,
        addContextItem: (item) => {
          void messenger.request("addContextItem", {
            item,
            historyIndex,
          });
        },
        selectedCode,
        config,
        fetch: (url, init) =>
          fetchwithRequestOptions(
            url,
            {
              ...init,
              signal: abortController.signal,
            },
            model.requestOptions,
          ),
        completionOptions,
        abortController,
      });
      let next = await gen.next();
      while (!next.done) {
        if (abortController.signal.aborted) {
          next = await gen.return(errorPromptLog);
          break;
        }
        if (next.value) {
          yield {
            role: "assistant",
            content: next.value,
          };
        }
        next = await gen.next();
      }
      if (!next.done) {
        throw new Error("Will never happen");
      }

      return next.value;
    } else {
      const gen = model.streamChat(
        messages,
        abortController.signal,
        isExternalAgentProvider(model.providerName)
          ? await withAgentTools(completionOptions, config, configHandler, ide)
          : completionOptions,
        messageOptions,
      );
      let next = await gen.next();
      while (!next.done) {
        if (abortController.signal.aborted) {
          next = await gen.return(errorPromptLog);
          break;
        }

        const chunk = next.value;

        yield chunk;
        next = await gen.next();
      }
      if (config.experimental?.readResponseTTS && "completion" in next.value) {
        void TTS.read(next.value?.completion);
      }

      if (!next.done) {
        throw new Error("Will never happen");
      }

      return next.value;
    }
  } catch (error) {
    // Moved error handling that was here to GUI, keeping try/catch for clean diff
    throw error;
  }
}
