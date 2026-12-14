import { Tool } from "../..";

import {
  MEMORY_TOOL_DESCRIPTION,
  MEMORY_TOOL_PARAMETERS,
} from "../../util/memory";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";

export const memoryTool: Tool = {
  type: "function",
  displayTitle: "Memory",
  wouldLikeTo: '{{{ action }}} the memory "{{{ name }}}"',
  isCurrently: 'updating the memory "{{{ name }}}"',
  hasAlready: 'used the memory "{{{ name }}}" ({{{ action }}})',
  readonly: false,
  group: BUILT_IN_GROUP_NAME,
  function: {
    name: BuiltInToolNames.Memory,
    description: MEMORY_TOOL_DESCRIPTION,
    parameters: MEMORY_TOOL_PARAMETERS,
  },
  defaultToolPolicy: "allowedWithoutPermission",
  systemMessageDescription: {
    prefix: `To save something about the user for future conversations, use the ${BuiltInToolNames.Memory} tool. For example:`,
    exampleArgs: [
      ["action", "save"],
      ["name", "Prefers pnpm"],
      ["description", "Package manager"],
      ["content", "Use pnpm, never npm."],
      ["scope", "global"],
    ],
  },
  toolCallIcon: "BookmarkIcon",
};
