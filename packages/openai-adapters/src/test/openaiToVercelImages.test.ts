import { generateText } from "ai";
import { MockLanguageModelV3 } from "ai/test";
import { describe, expect, it } from "vitest";
import { convertOpenAIMessagesToVercel } from "../openaiToVercelMessages.js";

const PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

function mockModel() {
  const calls: any[] = [];
  const model = new MockLanguageModelV3({
    // Take https images by URL, so the SDK doesn't download them
    supportedUrls: { "image/*": [/^https:\/\//] },
    doGenerate: async (options: any) => {
      calls.push(options.prompt);
      return {
        content: [{ type: "text", text: "ok" }],
        finishReason: { unified: "stop", raw: "stop" },
        usage: {
          inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
          outputTokens: { total: 1, text: 1, reasoning: 0 },
        },
        warnings: [],
      } as any;
    },
  });
  return { model, calls };
}

describe("convertOpenAIMessagesToVercel images", () => {
  it("passes text and image attachments to the model", async () => {
    const { model, calls } = mockModel();
    const messages = convertOpenAIMessagesToVercel([
      {
        role: "user",
        content: [
          { type: "text", text: "What is this?" },
          { type: "image_url", image_url: { url: PNG } },
          {
            type: "image_url",
            image_url: { url: "https://example.com/cat.png" },
          },
        ],
      },
    ]);

    const result = await generateText({
      model,
      messages: messages as any,
    });

    expect(result.text).toBe("ok");
    expect(calls).toHaveLength(1);
    const parts = calls[0][0].content;
    expect(parts[0]).toMatchObject({ type: "text", text: "What is this?" });
    expect(parts[1]).toMatchObject({ type: "file", mediaType: "image/png" });
    expect(parts[2]).toMatchObject({ type: "file" });
    expect(String(parts[2].data)).toBe("https://example.com/cat.png");
    expect(parts.length).toBe(3);
  });

  it("keeps plain string content", () => {
    expect(
      convertOpenAIMessagesToVercel([{ role: "user", content: "hi" }]),
    ).toEqual([{ role: "user", content: "hi" }]);
  });
});
