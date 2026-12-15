import { ResponseStats } from "core";
import { shallowEqual } from "react-redux";
import { useAppSelector } from "../../redux/hooks";
import { ToolTip } from "../gui/Tooltip";

/** Below a second as "0.8s", then "12s", "1m 05s" */
export function formatDuration(ms: number): string {
  const seconds = ms / 1000;
  if (seconds < 10) {
    return `${seconds.toFixed(1)}s`;
  }
  if (seconds < 60) {
    return `${Math.round(seconds)}s`;
  }
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ${String(Math.round(seconds % 60)).padStart(2, "0")}s`;
}

/** The stats of every model call in a reply, which may be several with tools */
export function summarizeResponseStats(stats: ResponseStats[]) {
  if (!stats.length) {
    return undefined;
  }
  const durationMs =
    Math.max(...stats.map((s) => s.endAt)) -
    Math.min(...stats.map((s) => s.startAt));
  const outputTokens = stats.reduce((sum, s) => sum + s.outputTokens, 0);
  const generatingMs = stats.reduce(
    (sum, s) => sum + (s.endAt - (s.firstOutputAt ?? s.startAt)),
    0,
  );
  const tokensPerSecond =
    generatingMs > 0 ? outputTokens / (generatingMs / 1000) : undefined;
  return {
    durationMs,
    outputTokens,
    tokensPerSecond,
    estimated: stats.some((s) => s.estimated),
  };
}

/** "12s · 48 tok/s" for the reply that ends at this history index */
export function ResponseStatsLabel({ index }: { index: number }) {
  // The stats objects keep their identity, so a shallow compare is enough
  const stats = useAppSelector((state) => {
    const found: ResponseStats[] = [];
    for (let i = index; i >= 0; i--) {
      const item = state.session.history[i];
      if (!item || item.message.role === "user") {
        break;
      }
      if (item.responseStats) {
        found.push(item.responseStats);
      }
    }
    return found;
  }, shallowEqual);
  const summary = summarizeResponseStats(stats);

  if (!summary) {
    return null;
  }
  const approx = summary.estimated ? "~" : "";
  const speed =
    summary.tokensPerSecond !== undefined
      ? `${approx}${Math.round(summary.tokensPerSecond)} tok/s`
      : undefined;

  return (
    <ToolTip
      place="top"
      content={`${approx}${summary.outputTokens.toLocaleString()} output tokens${
        summary.estimated ? ", estimated from the reply's length" : ""
      }`}
    >
      <span
        className="text-description-muted mr-auto tabular-nums"
        data-testid={`response-stats-${index}`}
      >
        {formatDuration(summary.durationMs)}
        {speed && ` · ${speed}`}
      </span>
    </ToolTip>
  );
}
