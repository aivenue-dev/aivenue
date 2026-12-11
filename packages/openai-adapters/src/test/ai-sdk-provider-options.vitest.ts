import { afterEach, describe, expect, it, vi } from "vitest";
import { AiSdkApi } from "../apis/AiSdk.js";

const thinkingConfig = { thinkingBudget: 128, includeThoughts: true };

function api() {
  return new AiSdkApi({
    provider: "ai-sdk",
    model: "google/gemini-2.5-flash",
    apiKey: "k",
    providerOptions: { google: { thinkingConfig } },
  });
}

function stubGemini(response: Response) {
  const fetchMock = vi.fn().mockResolvedValue(response);
  vi.stubGlobal("fetch", fetchMock);
  return () => JSON.parse(fetchMock.mock.calls[0][1].body);
}

const candidate = {
  content: { role: "model", parts: [{ text: "hi" }] },
  finishReason: "STOP",
};
const usageMetadata = { promptTokenCount: 1, candidatesTokenCount: 1 };

describe("AI SDK provider options", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends them with a chat request", async () => {
    const requestBody = stubGemini(
      new Response(JSON.stringify({ candidates: [candidate], usageMetadata }), {
        headers: { "content-type": "application/json" },
      }),
    );

    await api().chatCompletionNonStream(
      { model: "gemini", messages: [{ role: "user", content: "hi" }] },
      new AbortController().signal,
    );

    expect(requestBody().generationConfig.thinkingConfig).toEqual(
      thinkingConfig,
    );
  });

  it("sends them with a streamed chat request", async () => {
    const requestBody = stubGemini(
      new Response(
        `data: ${JSON.stringify({ candidates: [candidate], usageMetadata })}\n\n`,
        { headers: { "content-type": "text/event-stream" } },
      ),
    );

    for await (const _ of api().chatCompletionStream(
      {
        model: "gemini",
        messages: [{ role: "user", content: "hi" }],
        stream: true,
      },
      new AbortController().signal,
    )) {
      // drain
    }

    expect(requestBody().generationConfig.thinkingConfig).toEqual(
      thinkingConfig,
    );
  });
});
