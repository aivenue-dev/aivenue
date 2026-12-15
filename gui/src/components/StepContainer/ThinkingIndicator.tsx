import { ChatHistoryItem } from "core";
import { useEffect, useState } from "react";
import { useAppSelector } from "../../redux/hooks";
import { formatDuration } from "./ResponseStatsLabel";

interface ThinkingIndicatorProps {
  historyItem: ChatHistoryItem;
}

/**
 * While the last reply streams: a pulsing dot and how long it has taken,
 * with "Thinking" until the model writes something.
 */
const ThinkingIndicator = ({ historyItem }: ThinkingIndicatorProps) => {
  const isStreaming = useAppSelector((state) => state.session.isStreaming);
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!isStreaming) {
      return;
    }
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [isStreaming]);

  if (!isStreaming) {
    return null;
  }

  const hasContent = Array.isArray(historyItem.message.content)
    ? !!historyItem.message.content.length
    : !!historyItem.message.content;
  const isThinking =
    !hasContent || (!!historyItem.reasoning && !historyItem.reasoning.endAt);
  const elapsed = now - startedAt;

  return (
    <div
      className="text-description-muted flex items-center gap-2 px-2 pb-1 pt-2 text-xs"
      role="status"
    >
      <span className="aiv-live-dot !m-0" aria-hidden />
      <span className="tabular-nums">
        {isThinking ? "Thinking" : "Responding"}
        {elapsed >= 1000 && ` · ${formatDuration(elapsed)}`}
      </span>
    </div>
  );
};

export default ThinkingIndicator;
