import { ToolImpl } from ".";
import { runMemoryAction } from "../../util/memory";

export const memoryImpl: ToolImpl = async (args, extras) => {
  const [workspaceDir] = await extras.ide.getWorkspaceDirs();
  const result = runMemoryAction(args ?? {}, workspaceDir);
  return [
    {
      name: "Memory",
      description: typeof args?.name === "string" ? args.name : "",
      content: result.text,
      ...(result.filepath
        ? { uri: { type: "file" as const, value: result.filepath } }
        : {}),
    },
  ];
};
