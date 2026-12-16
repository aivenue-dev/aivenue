import { ConfigDependentToolParams, Tool } from "..";
import { loadSubagents } from "../config/markdown/loadMarkdownSkills";
import { isRecommendedAgentModel } from "../llm/toolSupport";
import * as toolDefinitions from "./definitions";
// Not in definitions/index: it takes the agents found, not config params
import { subagentTool } from "./definitions/subagent";

// I'm writing these as functions because we've messed up 3 TIMES by pushing to const, causing duplicate tool definitions on subsequent config loads.
export const getBaseToolDefinitions = () => [
  toolDefinitions.readFileTool,
  toolDefinitions.createNewFileTool,
  toolDefinitions.runTerminalCommandTool,
  toolDefinitions.globSearchTool,
  toolDefinitions.viewDiffTool,
  toolDefinitions.readCurrentlyOpenFileTool,
  toolDefinitions.lsTool,
  toolDefinitions.createRuleBlock,
  toolDefinitions.fetchUrlContentTool,
];

export const getConfigDependentToolDefinitions = async (
  params: ConfigDependentToolParams,
): Promise<Tool[]> => {
  const { modelName, enableExperimentalTools, isRemote } = params;
  const tools: Tool[] = [];

  tools.push(await toolDefinitions.requestRuleTool(params));
  tools.push(await toolDefinitions.readSkillTool(params));

  // Offered once an agent file is found, in Aivenue's or another agent's folder
  const subagents = await loadSubagents(params.ide);
  if (subagents.length > 0) {
    tools.push(subagentTool(subagents));
  }

  // Offered once a search backend is set up in config.yaml's webSearch block
  if (params.webSearch) {
    tools.push(toolDefinitions.searchWebTool);
  }

  if (params.memory) {
    tools.push(toolDefinitions.memoryTool, toolDefinitions.searchPastChatsTool);
  }

  if (enableExperimentalTools) {
    tools.push(
      toolDefinitions.viewRepoMapTool,
      toolDefinitions.viewSubdirectoryTool,
      toolDefinitions.codebaseTool,
    );
  }

  // Lets the model read the rest of a file too large for read_file
  tools.push(toolDefinitions.readFileRangeTool);

  if (modelName && isRecommendedAgentModel(modelName)) {
    tools.push(toolDefinitions.multiEditTool);
  } else {
    tools.push(toolDefinitions.editFileTool);
    tools.push(toolDefinitions.singleFindAndReplaceTool);
  }

  // missing support for remote os calls: https://github.com/microsoft/vscode/issues/252269
  if (!isRemote) {
    tools.push(toolDefinitions.grepSearchTool);
  }

  return tools;
};

export function serializeTool(tool: Tool) {
  const { preprocessArgs, evaluateToolCallPolicy, ...rest } = tool;
  return rest;
}
