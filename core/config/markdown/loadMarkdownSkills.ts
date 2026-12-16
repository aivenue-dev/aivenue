import os from "os";
import path from "path";

import { ConfigValidationError, parseMarkdownRule } from "@aivenue/config-yaml";
import z from "zod";
import { IDE, Skill } from "../..";
import { walkDir } from "../../indexing/walkDir";
import { localPathToUri } from "../../util/pathToUri";
import { getGlobalFolderWithName } from "../../util/paths";
import { findUriInDirs, joinPathsToUri } from "../../util/uri";
import {
  AgentFolder,
  HOME_AGENT_FOLDERS,
  HOME_SKILL_FOLDERS,
  SubagentDefinition,
  WORKSPACE_AGENT_FOLDERS,
  WORKSPACE_SKILL_FOLDERS,
  isSkillPathSearched,
  parseSubagentFile,
  uniqueByName,
} from "./agentFolders";

const skillFrontmatterSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
});

interface FolderUri {
  uri: string;
  source: string;
}

/** The folders to scan, in order: workspace, Aivenue's global, then home */
async function foldersToScan(
  ide: IDE,
  workspaceFolders: AgentFolder[],
  globalName: string,
  homeFolders: AgentFolder[],
): Promise<FolderUri[]> {
  const workspaceDirs = await ide.getWorkspaceDirs();
  const home = os.homedir();
  return [
    ...workspaceDirs.flatMap((dir) =>
      workspaceFolders.map((folder) => ({
        uri: joinPathsToUri(dir, ...folder.path.split("/")),
        source: folder.source,
      })),
    ),
    {
      uri: localPathToUri(getGlobalFolderWithName(globalName)),
      source: "Aivenue",
    },
    ...homeFolders.map((folder) => ({
      uri: localPathToUri(path.join(home, ...folder.path.split("/"))),
      source: folder.source,
    })),
  ];
}

async function findSkillFiles(ide: IDE, folder: FolderUri): Promise<string[]> {
  if (!(await ide.fileExists(folder.uri))) {
    return [];
  }
  const uris = await walkDir(folder.uri, ide, {
    source: "find skills",
  });
  return uris.filter(
    (uri) =>
      uri.endsWith("/SKILL.md") &&
      isSkillPathSearched(uri.slice(folder.uri.length)),
  );
}

/**
 * Skills from Aivenue's folders and the ones other coding agents install
 * skills in (see agentFolders.ts)
 */
export async function loadMarkdownSkills(ide: IDE) {
  const errors: ConfigValidationError[] = [];
  const skills: Skill[] = [];

  try {
    const folders = await foldersToScan(
      ide,
      WORKSPACE_SKILL_FOLDERS,
      "skills",
      HOME_SKILL_FOLDERS,
    );
    const found = await Promise.all(
      folders.map(async (folder) => ({
        folder,
        files: await findSkillFiles(ide, folder).catch(() => []),
      })),
    );

    const workspaceDirs = await ide.getWorkspaceDirs();
    for (const { folder, files } of found) {
      for (const fileUri of files) {
        try {
          const content = await ide.readFile(fileUri);
          const { frontmatter, markdown } = parseMarkdownRule(
            content,
          ) as unknown as { frontmatter: Skill; markdown: string };

          const validatedFrontmatter =
            skillFrontmatterSchema.parse(frontmatter);

          const filesInSkillsDirectory = (
            await walkDir(fileUri.substring(0, fileUri.lastIndexOf("/")), ide, {
              source: "get skill files",
            })
          )
            // do not include SKILL.md as it is already in content
            .filter((file) => !file.endsWith("SKILL.md"));

          const foundRelativeUri = findUriInDirs(fileUri, workspaceDirs);

          skills.push({
            ...validatedFrontmatter,
            content: markdown,
            path: foundRelativeUri.foundInDir
              ? foundRelativeUri.relativePathOrBasename
              : fileUri,
            files: filesInSkillsDirectory,
            source: folder.source,
            uri: fileUri,
          });
        } catch (error) {
          errors.push({
            fatal: false,
            message: `Failed to parse markdown skill file ${fileUri}: ${error instanceof Error ? error.message : error}`,
          });
        }
      }
    }
  } catch (err) {
    errors.push({
      fatal: false,
      message: `Error loading markdown skill files: ${err instanceof Error ? err.message : err}`,
    });
  }

  return { skills: uniqueByName(skills), errors };
}

/**
 * Sub-agents from Aivenue's subagents folders and Claude Code's, OpenCode's and
 * Cursor's: markdown files with a description and a prompt
 */
export async function loadSubagents(ide: IDE): Promise<SubagentDefinition[]> {
  const folders = await foldersToScan(
    ide,
    WORKSPACE_AGENT_FOLDERS,
    // .aivenue/agents already holds config profiles
    "subagents",
    HOME_AGENT_FOLDERS,
  );
  const perFolder = await Promise.all(
    folders.map(async (folder) => {
      try {
        if (!(await ide.fileExists(folder.uri))) {
          return [];
        }
        const entries = await ide.listDir(folder.uri);
        const files = entries
          .filter(
            ([name, type]) =>
              (type & 1) === 1 && name.toLowerCase().endsWith(".md"),
          )
          .map(([name]) => joinPathsToUri(folder.uri, name));
        const agents = await Promise.all(
          files.map(async (uri) => {
            try {
              return parseSubagentFile(
                await ide.readFile(uri),
                uri,
                folder.source,
              );
            } catch {
              return undefined;
            }
          }),
        );
        return agents.filter((agent) => agent !== undefined);
      } catch {
        return [];
      }
    }),
  );
  return uniqueByName(perFolder.flat());
}
