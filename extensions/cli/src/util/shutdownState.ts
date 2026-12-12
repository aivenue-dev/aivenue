/**
 * Whether the CLI is shutting down. Kept in its own module, like
 * errorState.ts, so tools can check it without importing exit.ts.
 */
let shuttingDown = false;

export function markShuttingDown(): void {
  shuttingDown = true;
}

export function isShuttingDown(): boolean {
  return shuttingDown;
}
