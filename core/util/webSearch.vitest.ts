import { describe, expect, it, vi } from "vitest";

import { searchWeb, WEB_SEARCH_NOT_CONFIGURED } from "./webSearch";

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? "OK" : "Error",
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

describe("searchWeb", () => {
  it("explains how to set it up when no backend is configured", async () => {
    await expect(searchWeb(undefined, "q", vi.fn())).rejects.toThrow(
      WEB_SEARCH_NOT_CONFIGURED,
    );
  });

  it("queries SearXNG's JSON API", async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      jsonResponse({
        results: [
          { title: "Node.js", url: "https://nodejs.org", content: "Runtime" },
          { title: "Other", url: "https://example.com", content: "x" },
        ],
      }),
    );
    const items = await searchWeb(
      { provider: "searxng", apiBase: "http://localhost:8080" },
      "node release",
      fetchFn,
      { maxResults: 1 },
    );
    expect(String(fetchFn.mock.calls[0][0])).toBe(
      "http://localhost:8080/search?q=node+release&format=json",
    );
    expect(items).toEqual([
      {
        name: "Node.js",
        description: "https://nodejs.org",
        content: "Node.js\nhttps://nodejs.org\n\nRuntime",
        uri: { type: "url", value: "https://nodejs.org" },
      },
    ]);
  });

  it("explains a SearXNG instance without JSON output", async () => {
    const fetchFn = vi.fn().mockResolvedValue(jsonResponse({}, 403));
    await expect(
      searchWeb(
        { provider: "searxng", apiBase: "http://localhost:8080" },
        "q",
        fetchFn,
      ),
    ).rejects.toThrow(/search\.formats/);
  });

  it("sends the Brave API key and reads web results", async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      jsonResponse({
        web: {
          results: [
            {
              title: "Brave",
              url: "https://brave.com",
              description: "Search",
              extra_snippets: ["More"],
            },
          ],
        },
      }),
    );
    const items = await searchWeb(
      { provider: "brave", apiKey: "brave-key" },
      "q",
      fetchFn,
    );
    expect(fetchFn.mock.calls[0][1].headers["X-Subscription-Token"]).toBe(
      "brave-key",
    );
    expect(items[0].content).toBe("Brave\nhttps://brave.com\n\nSearch\nMore");
  });

  it("uses Tavily's advanced depth for deep searches", async () => {
    const fetchFn = vi.fn().mockResolvedValue(
      jsonResponse({
        results: [{ title: "T", url: "https://t.dev", content: "c" }],
      }),
    );
    await searchWeb({ provider: "tavily", apiKey: "tvly-key" }, "q", fetchFn, {
      deep: true,
    });
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe("https://api.tavily.com/search");
    expect(init.headers.Authorization).toBe("Bearer tvly-key");
    expect(JSON.parse(init.body)).toMatchObject({
      query: "q",
      search_depth: "advanced",
    });
  });

  it("requires an API key for Brave and Tavily", async () => {
    await expect(
      searchWeb({ provider: "tavily" }, "q", vi.fn()),
    ).rejects.toThrow(/apiKey/);
  });

  it("reports HTTP errors with the response body", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValue(jsonResponse({ error: "bad key" }, 401));
    await expect(
      searchWeb({ provider: "brave", apiKey: "k" }, "q", fetchFn),
    ).rejects.toThrow(/Brave search failed: HTTP 401[\s\S]*bad key/);
  });
});
