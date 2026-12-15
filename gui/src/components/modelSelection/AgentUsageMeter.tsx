import type { AgentUsageInfo } from "core/protocol/core";
import { useContext, useEffect, useState } from "react";
import { IdeMessengerContext } from "../../context/IdeMessenger";
import { useAppSelector } from "../../redux/hooks";
import { selectSelectedChatModel } from "../../redux/slices/configSlice";
import {
  currentUsage,
  formatClock,
  tightestWindow,
} from "../../util/agentUsage";
import { installedAgentName } from "../../util/webSearch";
import { ToolTip } from "../gui/Tooltip";

const CELLS = 5;
const HIGH_PERCENT = 80;

/**
 * How much of an installed agent's usage is gone, from what its account
 * reported on the last run: the tightest window as five pixel cells, every
 * window in the tooltip. Hidden until the agent has reported any.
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
  if (!agentName || (!shown && !limited)) {
    return null;
  }

  const percent = limited ? 100 : Math.round(shown?.usedPercent ?? 0);
  const filled = Math.min(CELLS, Math.ceil((percent / 100) * CELLS));
  const tooltip = [
    limited ? `${agentName} is out of usage` : `${agentName} usage`,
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
  ].join("\n");

  return (
    <ToolTip
      place="top"
      content={<span className="whitespace-pre-line">{tooltip}</span>}
    >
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
