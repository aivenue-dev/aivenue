import { Tool } from "../..";

import {
  SEARCH_PAST_CHATS_DESCRIPTION,
  SEARCH_PAST_CHATS_PARAMETERS,
} from "../../util/memory";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

export const searchPastChatsTool: Tool = {
  type: "function",
  displayTitle: "Search Past Chats",
  wouldLikeTo: 'search past chats for "{{{ query }}}"',
  isCurrently: 'searching past chats for "{{{ query }}}"',
  hasAlready: 'searched past chats for "{{{ query }}}"',
  readonly: true,
  group: BUILT_IN_GROUP_NAME,
  function: {
    name: BuiltInToolNames.SearchPastChats,
    description: SEARCH_PAST_CHATS_DESCRIPTION,
    parameters: SEARCH_PAST_CHATS_PARAMETERS,
  },
  defaultToolPolicy: "allowedWithoutPermission",
  systemMessageDescription: {
    prefix: `To find an earlier conversation, use the ${BuiltInToolNames.SearchPastChats} tool with keywords. For example:`,
    exampleArgs: [["query", "cloudflare deploy"]],
  },
  toolCallIcon: "ClockIcon",
};
