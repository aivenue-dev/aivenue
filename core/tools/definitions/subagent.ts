import { Tool } from "../..";
import { SubagentDefinition } from "../../config/markdown/agentFolders";
import { BUILT_IN_GROUP_NAME, BuiltInToolNames } from "../builtIn";
import { shortDescription } from "./readSkill";

/**
 * Hands a task to a sub-agent: one of the agent files found in .aivenue/subagents
 * or another coding agent's folder. It works in its own conversation with
 * the tools that only read, and returns its report
 */
export function subagentTool(agents: SubagentDefinition[]): Tool {
  return {
    type: "function",
    displayTitle: "Sub-agent",
    wouldLikeTo: "ask {{{ agent }}} to {{{ description }}}",
    isCurrently: "asking {{{ agent }}} to {{{ description }}}",
    hasAlready: "asked {{{ agent }}} to {{{ description }}}",
    readonly: true,
    group: BUILT_IN_GROUP_NAME,
    function: {
      name: BuiltInToolNames.Subagent,
      description: `Hand a self-contained task to a sub-agent. It works in its own conversation, so it doesn't fill yours with what it reads, and it returns a report. Sub-agents can read and search files and the web but can't edit files or run commands. Give it everything it needs in the task: it doesn't see this conversation. Run several at once for independent tasks.

Available sub-agents:
${agents.map((agent) => `\n- ${agent.name}: ${shortDescription(agent.description)}`).join("")}`,
      parameters: {
        type: "object",
        required: ["agent", "description", "task"],
        properties: {
          agent: {
            type: "string",
            description: `The sub-agent to use: ${agents.map((agent) => agent.name).join(", ")}`,
          },
          description: {
            type: "string",
            description: "What it will do, in 3 to 6 words",
          },
          task: {
            type: "string",
            description:
              "The full task, with the files, names and goals it needs",
          },
        },
      },
    },
    defaultToolPolicy: "allowedWithoutPermission",
    toolCallIcon: "UserGroupIcon",
  };
}
