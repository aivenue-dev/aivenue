/**
 * Web search modes chosen per chat: off, ordinary search, or deep research.
 * Installed agents use their own search tools; other models use Aivenue's
 * search_web tool.
 */
export const WEB_SEARCH_MODES = ["off", "web", "deep"] as const;
export type WebSearchMode = (typeof WEB_SEARCH_MODES)[number];

/** Added to the system message (or an agent's prompt) in deep research mode */
export const DEEP_RESEARCH_INSTRUCTIONS = `Deep research mode is on. Research the question thoroughly before answering:
- Break it into the sub-questions the answer depends on.
- Search the web for each, with several differently worded queries, and read the most relevant pages in full instead of relying on search snippets.
- Prefer primary, official and recent sources. Cross-check important claims, and say where sources disagree.
- Keep researching until the answer is well supported, then write a structured answer that cites the source URL for each key claim.`;
