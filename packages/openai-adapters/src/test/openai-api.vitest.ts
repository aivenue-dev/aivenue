import { describe, expect, it, vi } from "vitest";
import { OpenAIApi } from "../apis/OpenAI.js";

function chunk(content: string | undefined, usage?: object) {
  return {
    id: "c",
    object: "chat.completion.chunk",
    created: 0,
    model: "gemini",
    choices:
      content === undefined
        ? []
        : [{ index: 0, delta: { content }, finish_reason: null }],
    ...(usage ? { usage } : {}),
  };
}

async function streamed(chunks: object[]) {
  const api = new OpenAIApi({
    provider: "openai",
    apiKey: "k",
    apiBase: "https://example.com/v1/",
  });
  api.openai.chat.completions.create = vi.fn().mockResolvedValue(
    (async function* () {
      yield* chunks;
    })(),
  ) as any;
  const out: any[] = [];
  for await (const c of api.chatCompletionStream(
    { model: "gemini", messages: [], stream: true },
    new AbortController().signal,
  )) {
    out.push(c);
  }
  return out;
}

describe("OpenAI stream with usage", () => {
  it("passes on content from chunks that also carry usage", async () => {
    const out = await streamed([
      chunk("Hello", { prompt_tokens: 3, completion_tokens: 1 }),
      chunk(" world", { prompt_tokens: 3, completion_tokens: 2 }),
    ]);

    const text = out.map((c) => c.choices[0]?.delta?.content ?? "").join("");
    expect(text).toBe("Hello world");
    expect(out.filter((c) => c.usage)).toEqual([
      expect.objectContaining({
        choices: [],
        usage: { prompt_tokens: 3, completion_tokens: 2 },
      }),
    ]);
  });

  it("emits a final usage-only chunk once, after the content", async () => {
    const usage = { prompt_tokens: 3, completion_tokens: 2 };
    const out = await streamed([chunk("Hi"), chunk(undefined, usage)]);

    expect(out).toHaveLength(2);
    expect(out[0].choices[0].delta.content).toBe("Hi");
    expect(out[1]).toEqual(expect.objectContaining({ choices: [], usage }));
  });
});

describe("OpenAI request timeout", () => {
  it("reads requestOptions.timeout as seconds", () => {
    const api = new OpenAIApi({
      provider: "openai",
      apiKey: "k",
      requestOptions: { timeout: 600 },
    });
    expect(api.openai.timeout).toBe(600_000);
  });
});
