import { runWebSearch } from "../webSearch.js";

import { Tool } from "./types.js";

export const webSearchTool: Tool = {
  name: "WebSearch",
  displayName: "Web Search",
  description:
    "Searches the web with the user's search service and returns the top results with their URLs. Use Fetch to read a result in full. Use it for questions that need current or external information, not for common programming knowledge.",
  parameters: {
    type: "object",
    required: ["query"],
    properties: {
      query: {
        type: "string",
        description: "The search query",
      },
    },
  },
  readonly: true,
  isBuiltIn: true,
  preprocess: async (args) => ({
    preview: [
      { type: "text", content: `Will search the web for: ${args.query}` },
    ],
    args,
  }),
  run: async (args: { query: string }): Promise<string> => {
    const results = await runWebSearch(args.query);
    return results.length
      ? results.map((result) => result.content).join("\n\n---\n\n")
      : "No results.";
  },
};
