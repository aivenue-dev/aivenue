import { afterEach, describe, expect, it, vi } from "vitest";
import { AiSdkApi } from "../apis/AiSdk.js";

function stubEmbeddings(count: number) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(
      JSON.stringify({
        object: "list",
        data: Array.from({ length: count }, (_, index) => ({
          object: "embedding",
          index,
          embedding: [index, 0.5],
        })),
        model: "text-embedding-3-small",
        usage: { prompt_tokens: 2, total_tokens: 2 },
      }),
      { headers: { "content-type": "application/json" } },
    ),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const api = () =>
  new AiSdkApi({
    provider: "ai-sdk",
    model: "openai/text-embedding-3-small",
    apiKey: "k",
  });

describe("AI SDK embeddings", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("embeds one input with the provider's embedding model", async () => {
    const fetchMock = stubEmbeddings(1);
    const result = await api().embed({
      model: "text-embedding-3-small",
      input: "hello",
    });

    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/embeddings$/);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      model: "text-embedding-3-small",
      input: ["hello"],
    });
    expect(result.data.map((d) => d.embedding)).toEqual([[0, 0.5]]);
  });

  it("embeds several inputs in one request", async () => {
    const fetchMock = stubEmbeddings(2);
    const result = await api().embed({
      model: "text-embedding-3-small",
      input: ["a", "b"],
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.data).toHaveLength(2);
  });
});
