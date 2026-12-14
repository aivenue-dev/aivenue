import {
  formatPastChats,
  MEMORY_TOOL_DESCRIPTION,
  MEMORY_TOOL_PARAMETERS,
  runMemoryAction,
  SEARCH_PAST_CHATS_DESCRIPTION,
  SEARCH_PAST_CHATS_PARAMETERS,
  searchPastChats,
} from "core/util/memory.js";

import { memoryWorkspaceDir } from "../memory.js";

import { Tool } from "./types.js";

export const memoryTool: Tool = {
  name: "Memory",
  displayName: "Memory",
  description: MEMORY_TOOL_DESCRIPTION,
  parameters: MEMORY_TOOL_PARAMETERS,
  // Writes only to Aivenue's memory folders, never the workspace's files
  readonly: true,
  isBuiltIn: true,
  preprocess: async (args) => ({
    preview: [
      {
        type: "text",
        content: `Will ${args.action} the memory "${args.name}"`,
      },
    ],
    args,
  }),
  run: async (args: Record<string, unknown>): Promise<string> =>
    runMemoryAction(args, memoryWorkspaceDir()).text,
};

export const searchPastChatsTool: Tool = {
  name: "SearchPastChats",
  displayName: "Search Past Chats",
  description: SEARCH_PAST_CHATS_DESCRIPTION,
  parameters: SEARCH_PAST_CHATS_PARAMETERS,
  readonly: true,
  isBuiltIn: true,
  preprocess: async (args) => ({
    preview: [
      { type: "text", content: `Will search past chats for: ${args.query}` },
    ],
    args,
  }),
  run: async (args: { query: string }): Promise<string> => {
    // Leave out the chat this search is part of
    const { getCurrentSession } = await import("../session.js");
    return formatPastChats(
      args.query,
      searchPastChats(args.query, {
        excludeSessionId: getCurrentSession().sessionId,
      }),
    );
  },
};
