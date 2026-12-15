import type { AgentUsageLimit, ExternalAgentProvider } from "./types.js";

/**
 * What Aivenue last learned about an agent's usage: the windows its account
 * reported, and whether a run was refused for being over a limit
 */
export interface ExternalAgentUsage {
  limits: AgentUsageLimit[];
  /** A run was refused for usage; the agent's own words */
  limitMessage?: string;
  /** When that limit lifts (epoch ms), if the agent said */
  limitedUntil?: number;
  updatedAt: number;
}

const usage = new Map<ExternalAgentProvider, ExternalAgentUsage>();

export function getExternalAgentUsage(
  provider: ExternalAgentProvider,
  now = Date.now(),
): ExternalAgentUsage | undefined {
  const current = usage.get(provider);
  if (current?.limitedUntil !== undefined && current.limitedUntil <= now) {
    // The limit has reset; what is left is the last known usage
    const { limitMessage: _, limitedUntil: __, ...rest } = current;
    usage.set(provider, rest);
    return rest;
  }
  return current;
}

/** Merges newly reported windows into what is known, by window name */
export function recordUsage(
  provider: ExternalAgentProvider,
  limits: AgentUsageLimit[],
  now = Date.now(),
) {
  const current = usage.get(provider);
  const byWindow = new Map(
    (current?.limits ?? []).map((limit) => [limit.window, limit]),
  );
  for (const limit of limits) {
    byWindow.set(limit.window, limit);
  }
  usage.set(provider, {
    ...current,
    limits: [...byWindow.values()],
    updatedAt: now,
  });
}

/** A run finished, so the agent isn't refusing for usage any more */
export function clearUsageLimit(provider: ExternalAgentProvider) {
  const current = usage.get(provider);
  if (current?.limitMessage !== undefined) {
    const { limitMessage: _, limitedUntil: __, ...rest } = current;
    usage.set(provider, rest);
  }
}

/** Records that a run was refused for usage, and until when */
export function recordUsageLimit(
  provider: ExternalAgentProvider,
  message: string,
  now = Date.now(),
): ExternalAgentUsage {
  const current = usage.get(provider);
  const limits = current?.limits ?? [];
  // A used-up window that resets latest is what holds the agent back
  const reachedResets = limits
    .filter((limit) => limit.reached && limit.resetsAt && limit.resetsAt > now)
    .map((limit) => limit.resetsAt!);
  const limitedUntil =
    parseResetTime(message, now) ??
    (reachedResets.length ? Math.max(...reachedResets) : undefined);
  const next: ExternalAgentUsage = {
    limits,
    limitMessage: message,
    limitedUntil,
    updatedAt: now,
  };
  usage.set(provider, next);
  return next;
}

const USAGE_LIMIT_PATTERNS = [
  /usage limit/i,
  /hit your (?:\w+ )?limit/i,
  /(?:5-hour|five-hour|weekly|session|opus|sonnet) limit/i,
  /rate limit reached/i,
  /out of (?:usage|credits)/i,
  /spend cap/i,
  /quota exceeded/i,
  /insufficient[_ ]quota/i,
];

/** Whether an agent's error means its account is out of usage */
export function isUsageLimitMessage(message: string): boolean {
  return USAGE_LIMIT_PATTERNS.some((pattern) => pattern.test(message));
}

const UNIT_MS: Record<string, number> = {
  d: 86_400_000,
  h: 3_600_000,
  m: 60_000,
  s: 1000,
};

/**
 * When a limit message says the limit lifts, as epoch ms:
 * - "Claude AI usage limit reached|1797382771"
 * - "try again in 2 hours 5 minutes", "resets in 3h 20m"
 * - "try again at 3:05 PM", "resets 3pm (Europe/Paris)",
 *   "try again at Dec 15th, 2026 3:05 PM"
 */
export function parseResetTime(
  message: string,
  now = Date.now(),
): number | undefined {
  const epoch = message.match(/\|(\d{10})\b/);
  if (epoch) {
    return Number(epoch[1]) * 1000;
  }

  const relative = message.match(
    /(?:try again|resets?) in ((?:\d+(?:\.\d+)?\s*(?:days?|d|hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\b[\s,]*(?:and\s+)?)+)/i,
  );
  if (relative) {
    let ms = 0;
    for (const [, amount, unit] of relative[1].matchAll(
      /(\d+(?:\.\d+)?)\s*([a-z]+)/gi,
    )) {
      ms += Number(amount) * (UNIT_MS[unit[0].toLowerCase()] ?? 0);
    }
    return ms > 0 ? now + ms : undefined;
  }

  const absolute = message.match(
    /(?:try again at|resets(?: at| on)?)\s+([^.\n(]+?)\s*(?:\([^)]*\))?\s*(?:[.\n]|$)/i,
  );
  if (!absolute) {
    return undefined;
  }
  const text = absolute[1].trim().replace(/(\d)(?:st|nd|rd|th)\b/gi, "$1");
  const clock = text.match(/^(\d{1,2})(?::(\d{2}))?\s*([ap]\.?m\.?)?$/i);
  if (clock) {
    let hours = Number(clock[1]);
    const minutes = Number(clock[2] ?? 0);
    const meridiem = clock[3]?.[0].toLowerCase();
    if (meridiem === "p" && hours < 12) hours += 12;
    if (meridiem === "a" && hours === 12) hours = 0;
    if (hours > 23 || minutes > 59) {
      return undefined;
    }
    const at = new Date(now);
    at.setHours(hours, minutes, 0, 0);
    // A time earlier than now is tomorrow's
    return at.getTime() <= now ? at.getTime() + UNIT_MS.d : at.getTime();
  }
  const parsed = Date.parse(text.replace(/(\d)\s*([ap])\.?m\.?$/i, "$1 $2M"));
  return Number.isNaN(parsed) ? undefined : parsed;
}

/** "5-hour", "Weekly", "Weekly Opus" from a window's length or kind */
export function usageWindowName(kind: string | number): string {
  if (typeof kind === "number") {
    if (kind === 10080) return "Weekly";
    if (kind % 1440 === 0) return `${kind / 1440}-day`;
    if (kind % 60 === 0) return `${kind / 60}-hour`;
    return `${kind}-minute`;
  }
  const names: Record<string, string> = {
    five_hour: "5-hour",
    seven_day: "Weekly",
    seven_day_opus: "Weekly Opus",
    seven_day_sonnet: "Weekly Sonnet",
    overage: "Extra usage",
  };
  return (
    names[kind] ??
    kind.replace(/_/g, " ").replace(/^\w/, (letter) => letter.toUpperCase())
  );
}
