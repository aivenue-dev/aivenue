import { readdir, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import type { AgentUsageLimit } from "./types.js";
import { usageWindowName } from "./usage.js";

/** How many days of Codex session folders to look through, newest first */
const DAYS_TO_SEARCH = 7;

/**
 * The windows in a Codex `rate_limits` snapshot, which Codex writes to its
 * session log after every model call
 */
export function parseCodexRateLimits(rateLimits: any): AgentUsageLimit[] {
  const limits: AgentUsageLimit[] = [];
  for (const window of [rateLimits?.primary, rateLimits?.secondary]) {
    if (!window || typeof window.used_percent !== "number") {
      continue;
    }
    limits.push({
      window:
        typeof window.window_minutes === "number"
          ? usageWindowName(window.window_minutes)
          : "Usage",
      usedPercent: window.used_percent,
      resetsAt:
        typeof window.resets_at === "number"
          ? window.resets_at * 1000
          : undefined,
      reached: window.used_percent >= 100,
    });
  }
  return limits;
}

/** The last rate limit snapshot in a Codex session log */
export function lastCodexRateLimits(
  log: string,
): AgentUsageLimit[] | undefined {
  const lines = log.split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i].includes('"rate_limits"')) {
      continue;
    }
    try {
      const limits = parseCodexRateLimits(
        JSON.parse(lines[i]).payload?.rate_limits,
      );
      if (limits.length) {
        return limits;
      }
    } catch {
      // A line still being written
    }
  }
  return undefined;
}

async function sortedDirs(dir: string): Promise<string[]> {
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort()
      .reverse();
  } catch {
    return [];
  }
}

/**
 * Codex's usage from its own session logs
 * (`$CODEX_HOME/sessions/YYYY/MM/DD/rollout-…-<thread id>.jsonl`): of the
 * given thread, or of the most recent session when there's none
 */
export async function readCodexUsage(
  threadId?: string,
): Promise<AgentUsageLimit[] | undefined> {
  const sessions = join(
    process.env.CODEX_HOME || join(homedir(), ".codex"),
    "sessions",
  );
  let daysSearched = 0;
  for (const year of await sortedDirs(sessions)) {
    for (const month of await sortedDirs(join(sessions, year))) {
      for (const day of await sortedDirs(join(sessions, year, month))) {
        if (daysSearched++ >= DAYS_TO_SEARCH) {
          return undefined;
        }
        const dir = join(sessions, year, month, day);
        let files: string[];
        try {
          files = (await readdir(dir))
            .filter((name) =>
              threadId
                ? name.endsWith(`${threadId}.jsonl`)
                : name.endsWith(".jsonl"),
            )
            .sort()
            .reverse();
        } catch {
          continue;
        }
        // Without a thread, the newest log that has a snapshot
        for (const file of files) {
          const limits = lastCodexRateLimits(
            await readFile(join(dir, file), "utf8").catch(() => ""),
          );
          if (limits || threadId) {
            return limits;
          }
        }
      }
    }
  }
  return undefined;
}
