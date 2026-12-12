import {
  ConfigValidationError,
  markdownToRule,
} from "@aivenue/config-yaml";
import { IDE, RuleWithSource } from "../..";
import { PROMPTS_DIR_NAME, RULES_DIR_NAME } from "../../promptFiles";
import { joinPathsToUri } from "../../util/uri";
import { getAllDotAivenueDefinitionFiles } from "../loadLocalAssistants";

export const SUPPORTED_AGENT_FILES = ["AGENTS.md", "AGENT.md", "CLAUDE.md"];
/** Says what an agent may do in the repository; read as guidance only */
export const POLICY_FILE = "POLICY.md";

/** The first of fileNames found at a workspace root, as an always-applied rule */
async function loadFirstRootFile(
  ide: IDE,
  workspaceDirs: string[],
  fileNames: string[],
): Promise<RuleWithSource | undefined> {
  for (const workspaceDir of workspaceDirs) {
    for (const fileName of fileNames) {
      const fileUri = joinPathsToUri(workspaceDir, fileName);
      try {
        if (!(await ide.fileExists(fileUri))) {
          continue;
        }
        const content = await ide.readFile(fileUri);
        const rule = markdownToRule(content, { uriType: "file", fileUri });
        return {
          ...rule,
          source: "agentFile",
          sourceFile: fileUri,
          alwaysApply: true,
        };
      } catch (e) {
        // Can't be read: try the next file
      }
    }
  }
  return undefined;
}

/**
 * Loads rules from markdown files in the .aivenue/rules and .aivenue/prompts directories,
 * the first agent file (AGENTS.md, AGENT.md, CLAUDE.md) and POLICY.md at a workspace root
 */
export async function loadMarkdownRules(ide: IDE): Promise<{
  rules: RuleWithSource[];
  errors: ConfigValidationError[];
}> {
  const errors: ConfigValidationError[] = [];
  const rules: RuleWithSource[] = [];

  // Agent files and POLICY.md at the workspace root apply to every request.
  // Only the first agent file found is used; POLICY.md is loaded alongside it.
  const workspaceDirs = await ide.getWorkspaceDirs();
  for (const fileNames of [SUPPORTED_AGENT_FILES, [POLICY_FILE]]) {
    const rule = await loadFirstRootFile(ide, workspaceDirs, fileNames);
    if (rule) {
      rules.push(rule);
    }
  }

  // Load markdown files from both .aivenue/rules and .aivenue/prompts
  const dirsToCheck = [RULES_DIR_NAME, PROMPTS_DIR_NAME];

  for (const dirName of dirsToCheck) {
    try {
      const markdownFiles = await getAllDotAivenueDefinitionFiles(
        ide,
        {
          includeGlobal: true,
          includeWorkspace: true,
          fileExtType: "markdown",
        },
        dirName,
      );

      // Filter to just .md files
      const mdFiles = markdownFiles.filter((file) => file.path.endsWith(".md"));

      // Process each markdown file
      for (const file of mdFiles) {
        try {
          const rule = markdownToRule(file.content, {
            uriType: "file",
            fileUri: file.path,
          });
          if (!rule.invokable) {
            rules.push({
              ...rule,
              source: "rules-block",
              sourceFile: file.path,
            });
          }
        } catch (e) {
          errors.push({
            fatal: false,
            message: `Failed to parse markdown rule file ${file.path}: ${e instanceof Error ? e.message : e}`,
          });
        }
      }
    } catch (e) {
      errors.push({
        fatal: false,
        message: `Error loading markdown rule files from ${dirName}: ${e instanceof Error ? e.message : e}`,
      });
    }
  }

  return { rules, errors };
}
