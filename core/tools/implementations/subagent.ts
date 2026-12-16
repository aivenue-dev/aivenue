import { ToolImpl } from ".";
import { loadSubagents } from "../../config/markdown/loadMarkdownSkills";
import { getStringArg } from "../parseArgs";
import { runSubagent } from "../subagent/runSubagent";

export const subagentImpl: ToolImpl = async (args, extras) => {
  const name = getStringArg(args, "agent");
  const task = getStringArg(args, "task");

  const agents = await loadSubagents(extras.ide);
  const agent = agents.find(
    (a) => a.name.toLowerCase() === name.trim().toLowerCase(),
  );
  if (!agent) {
    throw new Error(
      `No sub-agent named "${name}". Available: ${agents.map((a) => a.name).join(", ") || "none"}`,
    );
  }

  return [
    {
      name: `Sub-agent: ${agent.name}`,
      description: agent.description,
      content: await runSubagent(agent, task, extras),
    },
  ];
};
