import type { AgentUsageInfo } from "core/protocol/core";

export type AgentUsageWindow = AgentUsageInfo["limits"][number];

/** "3:05 PM" today, "Tue 3:05 PM" on another day */
export function formatClock(ms: number, now = Date.now()): string {
  const at = new Date(ms);
  const time = at.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
  return at.toDateString() === new Date(now).toDateString()
    ? time
    : `${at.toLocaleDateString([], { weekday: "short" })} ${time}`;
}

/** "2d 3h", "1h 12m", "8m", "under a minute" until the given time */
export function formatTimeUntil(ms: number, now = Date.now()): string {
  const minutes = Math.ceil((ms - now) / 60_000);
  if (minutes < 1) {
    return "under a minute";
  }
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const rest = minutes % 60;
  if (days) {
    return hours ? `${days}d ${hours}h` : `${days}d`;
  }
  if (hours) {
    return rest ? `${hours}h ${rest}m` : `${hours}h`;
  }
  return `${rest}m`;
}

/** A window whose reset has passed starts over, whatever was last reported */
export function currentUsage(
  limits: AgentUsageWindow[],
  now = Date.now(),
): AgentUsageWindow[] {
  return limits.map((limit) =>
    limit.resetsAt !== undefined && limit.resetsAt <= now
      ? { ...limit, usedPercent: 0, reached: false, resetsAt: undefined }
      : limit,
  );
}

/** The window closest to running out, which is the one worth showing */
export function tightestWindow(
  limits: AgentUsageWindow[],
): AgentUsageWindow | undefined {
  const score = (limit: AgentUsageWindow) =>
    limit.reached ? Infinity : (limit.usedPercent ?? -1);
  return limits.reduce<AgentUsageWindow | undefined>(
    (tightest, limit) =>
      !tightest || score(limit) > score(tightest) ? limit : tightest,
    undefined,
  );
}

/** "$0.22", "$0.004", "$12.40" */
export function formatUsd(usd: number): string {
  if (usd === 0) {
    return "$0";
  }
  if (usd < 0.01) {
    return `$${usd.toPrecision(1)}`;
  }
  return `$${usd.toFixed(2)}`;
}

/** "950", "12.3k", "1.2M" */
export function formatTokenCount(tokens: number): string {
  if (tokens < 1000) {
    return String(Math.round(tokens));
  }
  if (tokens < 1_000_000) {
    return `${(tokens / 1000).toFixed(tokens < 10_000 ? 1 : 0)}k`;
  }
  return `${(tokens / 1_000_000).toFixed(1)}M`;
}
