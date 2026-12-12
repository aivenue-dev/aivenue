import { backgroundJobService } from "../services/BackgroundJobService.js";
import { getSessionUsage } from "../session.js";
import { telemetryService } from "../telemetry/telemetryService.js";

import { hadUnhandledError } from "./errorState.js";
import { logger } from "./logger.js";
import { markShuttingDown } from "./shutdownState.js";

/**
 * Display session usage breakdown in verbose mode
 */
function displaySessionUsage(): void {
  const isVerbose = process.argv.includes("--verbose");
  if (!isVerbose) {
    return;
  }

  try {
    const usage = getSessionUsage();
    if (usage.totalCost === 0) {
      return; // No usage to display
    }

    logger.info("\n" + "=".repeat(60));
    logger.info("Session Usage Summary");
    logger.info("=".repeat(60));
    logger.info(`Total Cost: $${usage.totalCost.toFixed(6)}`);
    logger.info("");
    logger.info("Token Usage:");
    logger.info(`  Input Tokens:      ${usage.promptTokens.toLocaleString()}`);
    logger.info(
      `  Output Tokens:     ${usage.completionTokens.toLocaleString()}`,
    );

    if (usage.promptTokensDetails?.cachedTokens) {
      logger.info(
        `  Cache Read Tokens: ${usage.promptTokensDetails.cachedTokens.toLocaleString()}`,
      );
    }

    if (usage.promptTokensDetails?.cacheWriteTokens) {
      logger.info(
        `  Cache Write Tokens: ${usage.promptTokensDetails.cacheWriteTokens.toLocaleString()}`,
      );
    }

    const totalTokens = usage.promptTokens + usage.completionTokens;
    logger.info(`  Total Tokens:      ${totalTokens.toLocaleString()}`);
    logger.info("=".repeat(60) + "\n");
  } catch (err) {
    logger.debug("Failed to display session usage (non-critical)", err as any);
  }
}

/**
 * Exit the process after flushing telemetry and error reporting.
 * Use this instead of process.exit() to avoid losing metrics/logs.
 *
 * If any unhandled errors occurred during execution and the requested
 * exit code is 0 (success), this will exit with code 1 instead to
 * signal that the process encountered errors.
 */
export async function gracefulExit(code: number = 0): Promise<void> {
  // From here on no new tool call may start: cleanup below is async, and a
  // model stream that is still running could otherwise run a tool after
  // the user pressed Ctrl+C
  markShuttingDown();

  // Display session usage breakdown in verbose mode
  displaySessionUsage();

  try {
    const runningJobs = backgroundJobService.getRunningJobCount();
    if (runningJobs > 0) {
      logger.debug(`Killing ${runningJobs} background job(s) on exit`);
      backgroundJobService.killAllJobs();
    }
  } catch (err) {
    logger.debug("Background job cleanup error (ignored)", err as any);
  }

  try {
    // Flush metrics (forceFlush + shutdown inside service)
    await telemetryService.shutdown();
  } catch (err) {
    logger.debug("Telemetry shutdown error (ignored)", err as any);
  }

  // If we're trying to exit with success (0) but had unhandled errors,
  // exit with 1 instead to signal failure
  const finalCode = code === 0 && hadUnhandledError() ? 1 : code;

  // Exit the process
  process.exit(finalCode);
}
