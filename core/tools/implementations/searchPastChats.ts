import { ToolImpl } from ".";
import { formatPastChats, searchPastChats } from "../../util/memory";
import { getStringArg } from "../parseArgs";

export const searchPastChatsImpl: ToolImpl = async (args, extras) => {
  const query = getStringArg(args, "query");
  const matches = searchPastChats(query, {
    excludeSessionId: extras.sessionId,
  });
  return [
    {
      name: "Past chats",
      description: query,
      content: formatPastChats(query, matches),
    },
  ];
};
