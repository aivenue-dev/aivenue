import { CurrencyDollarIcon } from "@heroicons/react/24/outline";
import type { AgentUsageInfo } from "core/protocol/core";
import { useContext, useEffect, useState } from "react";
import { IdeMessengerContext } from "../../context/IdeMessenger";
import { useAppSelector } from "../../redux/hooks";
import { selectSelectedChatModel } from "../../redux/slices/configSlice";
import {
  currentUsage,
  formatClock,
  formatTokenCount,
  formatUsd,
  tightestWindow,
} from "../../util/agentUsage";
import { installedAgentName } from "../../util/webSearch";
import { ToolTip } from "../gui/Tooltip";

const CELLS = 5;
const HIGH_PERCENT = 80;

/**
 * How much of an installed agent's usage is gone, from what its account
 * reported on the last run: the tightest window as five pixel cells, every
 * window in the tooltip. Agents without limits (most, on an API key) show
 * what today's runs cost instead. Hidden until there is either.
 */
export function AgentUsageMeter() {
  const ideMessenger = useContext(IdeMessengerContext);
  const model = useAppSelector(selectSelectedChatModel);
  const isStreaming = useAppSelector((state) => state.session.isStreaming);
  const usageLimit = useAppSelector((state) => state.session.usageLimit);
  const [usage, setUsage] = useState<AgentUsageInfo | null>(null);
  const agentName = installedAgentName(model);
  const modelTitle = model?.title;

  useEffect(() => setUsage(null), [modelTitle]);

  // Read again after every run, which is when the agent reports it
  useEffect(() => {
    if (!agentName || !modelTitle || isStreaming) {
      return;
    }
    let cancelled = false;
    void ideMessenger
      .request("externalAgents/usage", { modelTitle })
      .then((result) => {
        if (!cancelled && result.status === "success") {
          setUsage(result.content);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [agentName, modelTitle, isStreaming, usageLimit, ideMessenger]);

  const now = Date.now();
  const limits = currentUsage(usage?.limits ?? [], now);
  const limited =
    !!usage?.limitMessage &&
    (usage.limitedUntil === undefined || usage.limitedUntil > now);
  const shown = tightestWindow(limits);
  const spend = usage?.spendToday;
  if (!agentName || (!shown && !limited && !spend)) {
    return null;
  }

  const spendLine = spend && spendSummary(spend);
  const tooltip = [
    limited
      ? `${agentName} is out of usage`
      : shown
        ? `${agentName} usage`
        : `${agentName} today`,
    ...limits.map(
      (limit) =>
        `${limit.window}: ${
          limit.reached
            ? "used up"
            : limit.usedPercent !== undefined
              ? `${Math.round(limit.usedPercent)}% used`
              : "in use"
        }${limit.resetsAt ? ` · resets ${formatClock(limit.resetsAt, now)}` : ""}`,
    ),
    spendLine && (shown || limited ? `Today: ${spendLine}` : spendLine),
  ]
    .filter(Boolean)
    .join("\n");
  const content = <span className="whitespace-pre-line">{tooltip}</span>;

  // No limits to show (most agents on an API key): what today has cost
  if (!shown && !limited && spend) {
    return (
      <ToolTip place="top" content={content}>
        <span
          className="text-description-muted inline-flex items-center gap-0.5 tabular-nums"
          data-testid="agent-usage-meter"
          aria-label={tooltip}
        >
          {spend.costUsd !== undefined ? (
            <>
              <CurrencyDollarIcon className="h-3 w-3" aria-hidden />
              {formatUsd(spend.costUsd).slice(1)}
            </>
          ) : (
            `${formatTokenCount(spend.promptTokens + spend.generatedTokens)} tok`
          )}
        </span>
      </ToolTip>
    );
  }

  const percent = limited ? 100 : Math.round(shown?.usedPercent ?? 0);
  const filled = Math.min(CELLS, Math.ceil((percent / 100) * CELLS));

  return (
    <ToolTip place="top" content={content}>
      <span
        className="text-description-muted inline-flex items-center gap-1 tabular-nums"
        data-testid="agent-usage-meter"
        aria-label={tooltip}
      >
        <span
          className="aiv-meter"
          data-level={limited || percent >= HIGH_PERCENT ? "high" : undefined}
          aria-hidden
        >
          {Array.from({ length: CELLS }, (_, cell) => (
            <i key={cell} data-on={cell < filled || undefined} />
          ))}
        </span>
        {limited ? "Out" : `${percent}%`}
      </span>
    </ToolTip>
  );
}

/** "12.3k in · 1.2k out · $0.31", saying when only some runs were priced */
export function spendSummary(
  spend: NonNullable<AgentUsageInfo["spendToday"]>,
): string {
  const parts = [
    `${formatTokenCount(spend.promptTokens)} in`,
    `${formatTokenCount(spend.generatedTokens)} out`,
  ];
  if (spend.costUsd !== undefined) {
    parts.push(
      spend.pricedCalls < spend.calls
        ? `${formatUsd(spend.costUsd)} for ${spend.pricedCalls} of ${spend.calls} runs`
        : formatUsd(spend.costUsd),
    );
  }
  return parts.join(" · ");
}
