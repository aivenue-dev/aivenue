import { streamSse } from "@aivenue/fetch";
import { CompletionOptions, LLMOptions } from "../../index.js";
import { LlmApiRequestType } from "../openaiTypeConverters.js";
import OpenAI from "./OpenAI.js";

/**
 * Chat goes to llama-server's OpenAI-compatible /chat/completions, so the
 * model's own chat template applies, along with chat_template_kwargs such
 * as enable_thinking. Raw completions (autocomplete) keep using /completion.
 */
class LlamaCpp extends OpenAI {
  static providerName = "llama.cpp";
  static defaultOptions: Partial<LLMOptions> = {
    apiBase: "http://127.0.0.1:8080/",
  };

  protected useOpenAIAdapterFor: (LlmApiRequestType | "*")[] = [
    "chat",
    "streamChat",
  ];

  private _convertCompletionArgs(options: CompletionOptions) {
    const finalOptions = {
      n_predict: options.maxTokens,
      frequency_penalty: options.frequencyPenalty,
      presence_penalty: options.presencePenalty,
      min_p: options.minP,
      mirostat: options.mirostat,
      stop: options.stop,
      top_k: options.topK,
      top_p: options.topP,
      temperature: options.temperature,
    };

    return finalOptions;
  }

  protected async *_streamComplete(
    prompt: string,
    signal: AbortSignal,
    options: CompletionOptions,
  ): AsyncGenerator<string> {
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${this.apiKey}`,
      ...this.requestOptions?.headers,
    };

    const resp = await this.fetch(new URL("completion", this.apiBase), {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: this.model,
        prompt,
        stream: true,
        ...this._convertCompletionArgs(options),
      }),
      signal,
    });

    for await (const value of streamSse(resp)) {
      if (value.content) {
        yield value.content;
      }
    }
  }
}

export default LlamaCpp;
