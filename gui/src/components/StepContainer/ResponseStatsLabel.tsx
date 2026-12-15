import {
  BoltIcon,
  ClockIcon,
  CurrencyDollarIcon,
} from "@heroicons/react/24/outline";
import { ResponseStats } from "core";
import { useEffect, useState } from "react";
import { shallowEqual } from "react-redux";
import { useAppSelector } from "../../redux/hooks";
import { formatUsd } from "../../util/agentUsage";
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
  const endAt = Math.max(...stats.map((s) => s.endAt));
  const durationMs = endAt - Math.min(...stats.map((s) => s.startAt));
  const outputTokens = stats.reduce((sum, s) => sum + s.outputTokens, 0);
  const generatingMs = stats.reduce(
    (sum, s) => sum + (s.endAt - (s.firstOutputAt ?? s.startAt)),
    0,
  );
  const tokensPerSecond =
    generatingMs > 0 ? outputTokens / (generatingMs / 1000) : undefined;
  // Only what was reported; a reply with none has neither
  const sumReported = (values: (number | undefined)[]) =>
    values.some((value) => value !== undefined)
      ? values.reduce<number>((sum, value) => sum + (value ?? 0), 0)
      : undefined;
  return {
    inputTokens: sumReported(stats.map((s) => s.inputTokens)),
    costUsd: sumReported(stats.map((s) => s.costUsd)),
    endAt,
    durationMs,
    outputTokens,
    tokensPerSecond,
    estimated: stats.some((s) => s.estimated),
  };
}

const COUNT_UP_MS = 480;
const FRESH_MS = 4000;

/** Counts up to the value once, the way a scoreboard does, for a fresh reply */
function useCountUp(target: number, fresh: boolean) {
  const [value, setValue] = useState(fresh ? 0 : target);
  useEffect(() => {
    if (
      !fresh ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      setValue(target);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / COUNT_UP_MS);
      setValue(target * t);
      if (t < 1) {
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, fresh]);
  return value;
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
  return <StatsHud summary={summary} index={index} />;
}

function StatsHud({
  summary,
  index,
}: {
  summary: NonNullable<ReturnType<typeof summarizeResponseStats>>;
  index: number;
}) {
  // Only a reply that just finished counts up; older ones show their score
  const [fresh] = useState(() => Date.now() - summary.endAt < FRESH_MS);
  const duration = useCountUp(summary.durationMs, fresh);
  const speed = useCountUp(summary.tokensPerSecond ?? 0, fresh);
  const approx = summary.estimated ? "~" : "";

  return (
    <ToolTip
      place="top"
      content={[
        summary.inputTokens !== undefined &&
          `${summary.inputTokens.toLocaleString()} input tokens`,
        `${approx}${summary.outputTokens.toLocaleString()} output tokens${
          summary.estimated ? ", estimated from the reply's length" : ""
        }`,
        summary.costUsd !== undefined &&
          `${formatUsd(summary.costUsd)}, as priced by the provider`,
      ]
        .filter(Boolean)
        .join(" · ")}
    >
      <span
        className="aiv-hud text-description-muted mr-auto"
        data-testid={`response-stats-${index}`}
      >
        <span>
          <ClockIcon className="h-3 w-3" aria-hidden />
          {formatDuration(duration)}
        </span>
        {summary.tokensPerSecond !== undefined && (
          <span>
            <BoltIcon className="h-3 w-3" aria-hidden />
            {approx}
            {Math.round(speed)} tok/s
          </span>
        )}
        {summary.costUsd !== undefined && (
          <span>
            <CurrencyDollarIcon className="h-3 w-3" aria-hidden />
            {formatUsd(summary.costUsd).slice(1)}
          </span>
        )}
      </span>
    </ToolTip>
  );
}
