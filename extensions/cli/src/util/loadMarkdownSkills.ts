import * as fs from "fs";
import fsPromises from "fs/promises";
import * as os from "os";
import * as path from "path";

import { parseMarkdownRule } from "@aivenue/config-yaml";
import {
  HOME_SKILL_FOLDERS,
  WORKSPACE_SKILL_FOLDERS,
  isSkillPathSearched,
  uniqueByName,
} from "core/config/markdown/agentFolders.js";
import { WalkerSync } from "ignore-walk";
import { z } from "zod";

import { env } from "../env.js";

export interface Skill {
  name: string;
  description: string;
  path: string;
  content: string;
  files: string[];
  /** The agent whose folder it was found in, such as Claude Code */
  source?: string;
}

export interface LoadSkillsResult {
  skills: Skill[];
  errors: { fatal: boolean; message: string }[];
}

const skillFrontmatterSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
});

const SKILLS_DIR = "skills";

/**get the relative path if the filePath is within the current working directory
 * otherwise return the absolute path
 */
function getRelativePath(cwd: string, filePath: string) {
  return filePath.startsWith(cwd)
    ? path.join(".", path.relative(cwd, filePath))
    : filePath;
}

function getFilePathsInSkillDirectory(
  cwd: string,
  skillFilePath: string,
): string[] {
  const skillDir = path.dirname(skillFilePath);
  if (!fs.existsSync(skillDir)) return [];

  const walker = new WalkerSync({
    path: skillDir,
    includeEmpty: false,
    follow: false,
  });

  const files = walker.start().result as string[];
  return files
    .map((filePath) => path.join(skillDir, filePath))
    .filter((filePath) => !filePath.endsWith("SKILL.md"))
    .map((filePath) => getRelativePath(cwd, filePath));
}

/** The SKILL.md files below a skills folder, skipping hidden folders */
async function getSkillFilesFromDir(
  dirPath: string,
  relative = "",
): Promise<string[]> {
  let entries: fs.Dirent[];
  try {
    entries = await fsPromises.readdir(path.join(dirPath, relative), {
      withFileTypes: true,
    });
  } catch {
    return [];
  }
  if (entries.some((entry) => entry.name === "SKILL.md")) {
    return [path.join(dirPath, relative, "SKILL.md")];
  }
  const found = await Promise.all(
    entries
      .filter((entry) => entry.isDirectory() || entry.isSymbolicLink())
      .map((entry) => path.join(relative, entry.name))
      .filter((child) => isSkillPathSearched(path.join(child, "SKILL.md")))
      .map((child) => getSkillFilesFromDir(dirPath, child)),
  );
  return found.flat();
}

/** Skills folders in order: workspace, Aivenue's global, then other agents' */
function skillFolders(cwd: string): { dir: string; source: string }[] {
  const home = os.homedir();
  return [
    ...WORKSPACE_SKILL_FOLDERS.map((folder) => ({
      dir: path.join(cwd, ...folder.path.split("/")),
      source: folder.source,
    })),
    { dir: path.join(env.aivenueHome, SKILLS_DIR), source: "Aivenue" },
    ...HOME_SKILL_FOLDERS.map((folder) => ({
      dir: path.join(home, ...folder.path.split("/")),
      source: folder.source,
    })),
  ];
}

export async function loadMarkdownSkills(): Promise<LoadSkillsResult> {
  const errors: { fatal: boolean; message: string }[] = [];
  const skills: Skill[] = [];

  const cwd = process.cwd();

  try {
    const skillFilePaths = (
      await Promise.all(
        skillFolders(cwd).map(async ({ dir, source }) =>
          (await getSkillFilesFromDir(dir)).map((file) => ({ file, source })),
        ),
      )
    ).flat();

    const loaded: (Skill | undefined)[] = await Promise.all(
      skillFilePaths.map(async ({ file: skillFilePath, source }) => {
        try {
          const content = await fsPromises.readFile(skillFilePath, "utf-8");
          const { frontmatter, markdown } = parseMarkdownRule(content) as {
            frontmatter: { name?: string; description?: string };
            markdown: string;
          };

          const validatedFrontmatter =
            skillFrontmatterSchema.parse(frontmatter);

          const filesInSkillsDirectory = getFilePathsInSkillDirectory(
            cwd,
            skillFilePath,
          );

          return {
            ...validatedFrontmatter,
            content: markdown,
            path: getRelativePath(cwd, skillFilePath),
            files: filesInSkillsDirectory,
            source,
          };
        } catch (error) {
          errors.push({
            fatal: false,
            message: `Failed to parse markdown skill file ${skillFilePath}: ${error instanceof Error ? error.message : error}`,
          });
          return undefined;
        }
      }),
    );
    // Folders were read in parallel; keep their order so earlier ones win
    skills.push(
      ...uniqueByName<Skill>(
        loaded.filter((skill): skill is Skill => skill !== undefined),
      ),
    );
  } catch (err) {
    errors.push({
      fatal: false,
      message: `Error loading markdown skill files: ${err instanceof Error ? err.message : err}`,
    });
  }

  return { skills, errors };
}

export function getSkillSlashCommandName(skill: Skill): string {
  // Normalize skill name to lowercase and sanitize for use as command name
  const base = skill.name.trim().toLowerCase();
  const safe = base
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "");

  if (safe) {
    return `skill-${safe}`;
  }

  // Fallback to directory name if skill name is invalid
  const dirName = path
    .basename(path.dirname(skill.path))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "");

  const fallback = dirName || "skill";
  return `skill-${fallback}`;
}
