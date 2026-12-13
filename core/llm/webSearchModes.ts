// The webview imports this, so it takes the plain module rather than the
// package entry point, which pulls in Node-only code
export {
  DEEP_RESEARCH_INSTRUCTIONS,
  WEB_SEARCH_MODES,
  type WebSearchMode,
} from "@aivenue/openai-adapters/dist/webSearch.js";
