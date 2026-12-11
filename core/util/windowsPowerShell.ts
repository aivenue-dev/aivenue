import fs from "node:fs";
import path from "node:path";

const LEGACY_POWERSHELL = "powershell.exe";

/**
 * Returns the full path of pwsh.exe (PowerShell 7+) if it is in one of the
 * PATH directories, otherwise Windows PowerShell 5.1.
 */
export function findWindowsPowerShell(
  pathValue: string | undefined,
  exists: (file: string) => boolean = fs.existsSync,
): string {
  for (const dir of (pathValue ?? "").split(path.win32.delimiter)) {
    const trimmed = dir.trim().replace(/^"(.*)"$/, "$1");
    if (!trimmed) {
      continue;
    }
    const candidate = path.win32.join(trimmed, "pwsh.exe");
    if (exists(candidate)) {
      return candidate;
    }
  }
  return LEGACY_POWERSHELL;
}

let cached: string | undefined;

/** Cached {@link findWindowsPowerShell} for the current PATH. */
export function getWindowsPowerShell(): string {
  cached ??= findWindowsPowerShell(process.env.PATH);
  return cached;
}
