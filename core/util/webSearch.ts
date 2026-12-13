import type { WebSearchConfig } from "@aivenue/config-yaml";

import type { ContextItem, FetchFunction } from "..";

export const WEB_SEARCH_NOT_CONFIGURED =
  "Web search isn't set up. Add a webSearch block (SearXNG, Brave or Tavily) to config.yaml: https://docs.aivenue.dev/customize/deep-dives/web-search";

const DEFAULT_MAX_RESULTS = 5;

interface SearchResult {
  title: string;
  url: string;
  snippet: string;
}

export interface WebSearchOptions {
  maxResults?: number;
  /** Ask the backend for more thorough results, where it supports that */
  deep?: boolean;
}

async function readJson(response: any, service: string): Promise<any> {
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(
      `${service} search failed: HTTP ${response.status} ${response.statusText}\n\n${body}`,
    );
  }
  return response.json();
}

function requireApiKey(config: WebSearchConfig, service: string): string {
  if (!config.apiKey) {
    throw new Error(
      `${service} web search needs an apiKey in the webSearch block of config.yaml.`,
    );
  }
  return config.apiKey;
}

async function searchSearxng(
  config: WebSearchConfig,
  query: string,
  maxResults: number,
  fetchFn: FetchFunction,
): Promise<SearchResult[]> {
  if (!config.apiBase) {
    throw new Error(
      "SearXNG web search needs apiBase (your instance URL, e.g. http://localhost:8080) in the webSearch block of config.yaml.",
    );
  }
  const url = new URL("search", config.apiBase.replace(/\/?$/, "/"));
  url.searchParams.set("q", query);
  url.searchParams.set("format", "json");
  const response = await fetchFn(url, {
    headers: { Accept: "application/json" },
  });
  if (response.status === 403) {
    throw new Error(
      `SearXNG at ${config.apiBase} refused JSON results (HTTP 403). Add "json" to search.formats in the instance's settings.yml.`,
    );
  }
  const data = await readJson(response, "SearXNG");
  return (data.results ?? []).slice(0, maxResults).map((result: any) => ({
    title: result.title ?? result.url,
    url: result.url,
    snippet: result.content ?? "",
  }));
}

async function searchBrave(
  config: WebSearchConfig,
  query: string,
  maxResults: number,
  fetchFn: FetchFunction,
): Promise<SearchResult[]> {
  const url = new URL(
    config.apiBase ?? "https://api.search.brave.com/res/v1/web/search",
  );
  url.searchParams.set("q", query);
  url.searchParams.set("count", String(maxResults));
  const response = await fetchFn(url, {
    headers: {
      Accept: "application/json",
      "X-Subscription-Token": requireApiKey(config, "Brave"),
    },
  });
  const data = await readJson(response, "Brave");
  return (data.web?.results ?? []).slice(0, maxResults).map((result: any) => ({
    title: result.title ?? result.url,
    url: result.url,
    snippet: [result.description, ...(result.extra_snippets ?? [])]
      .filter(Boolean)
      .join("\n"),
  }));
}

async function searchTavily(
  config: WebSearchConfig,
  query: string,
  maxResults: number,
  deep: boolean,
  fetchFn: FetchFunction,
): Promise<SearchResult[]> {
  const response = await fetchFn(
    config.apiBase ?? "https://api.tavily.com/search",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${requireApiKey(config, "Tavily")}`,
      },
      body: JSON.stringify({
        query,
        max_results: maxResults,
        search_depth: deep ? "advanced" : "basic",
      }),
    },
  );
  const data = await readJson(response, "Tavily");
  return (data.results ?? []).slice(0, maxResults).map((result: any) => ({
    title: result.title ?? result.url,
    url: result.url,
    snippet: result.content ?? "",
  }));
}

/** Searches the web with the backend chosen in config.yaml's webSearch block */
export async function searchWeb(
  config: WebSearchConfig | undefined,
  query: string,
  fetchFn: FetchFunction,
  options: WebSearchOptions = {},
): Promise<ContextItem[]> {
  if (!config) {
    throw new Error(WEB_SEARCH_NOT_CONFIGURED);
  }
  const maxResults =
    options.maxResults ?? config.maxResults ?? DEFAULT_MAX_RESULTS;

  let results: SearchResult[];
  switch (config.provider) {
    case "searxng":
      results = await searchSearxng(config, query, maxResults, fetchFn);
      break;
    case "brave":
      results = await searchBrave(config, query, maxResults, fetchFn);
      break;
    case "tavily":
      results = await searchTavily(
        config,
        query,
        maxResults,
        options.deep ?? false,
        fetchFn,
      );
      break;
    default:
      throw new Error(
        `Unknown web search provider "${(config as any).provider}". Use searxng, brave or tavily.`,
      );
  }

  return results.map((result) => ({
    name: result.title,
    description: result.url,
    content: `${result.title}\n${result.url}\n\n${result.snippet}`.trim(),
    uri: { type: "url", value: result.url },
  }));
}
