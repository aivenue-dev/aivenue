import * as fs from "fs";
import * as os from "os";
import * as path from "path";

import {
  HOME_AGENT_FOLDERS,
  SubagentDefinition,
  WORKSPACE_AGENT_FOLDERS,
  parseSubagentFile,
  uniqueByName,
} from "core/config/markdown/agentFolders.js";

import { env } from "../env.js";

/**
 * Sub-agent files from .aivenue/subagents and the folders Claude Code,
 * OpenCode and Cursor keep theirs in. Read synchronously: the folders are
 * small and the subagent tool is built synchronously
 */
export function loadSubagentFiles(cwd = process.cwd()): SubagentDefinition[] {
  const home = os.homedir();
  const folders = [
    ...WORKSPACE_AGENT_FOLDERS.map((folder) => ({
      dir: path.join(cwd, ...folder.path.split("/")),
      source: folder.source,
    })),
    // .aivenue/agents already holds config profiles
    { dir: path.join(env.aivenueHome, "subagents"), source: "Aivenue" },
    ...HOME_AGENT_FOLDERS.map((folder) => ({
      dir: path.join(home, ...folder.path.split("/")),
      source: folder.source,
    })),
  ];

  const agents: SubagentDefinition[] = [];
  for (const { dir, source } of folders) {
    let names: string[];
    try {
      names = fs.readdirSync(dir).filter((name) => /\.md$/i.test(name));
    } catch {
      continue;
    }
    for (const name of names) {
      const file = path.join(dir, name);
      try {
        const agent = parseSubagentFile(
          fs.readFileSync(file, "utf-8"),
          file,
          source,
        );
        if (agent) {
          agents.push(agent);
        }
      } catch {
        // Not a sub-agent file
      }
    }
  }
  return uniqueByName(agents);
}
