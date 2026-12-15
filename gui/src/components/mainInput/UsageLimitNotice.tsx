import { ArrowPathIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { useEffect, useRef, useState } from "react";
import { useResubmitLastMessage } from "../../hooks/useResubmitLastMessage";
import { useAppDispatch, useAppSelector } from "../../redux/hooks";
import {
  setUsageLimit,
  setUsageLimitResume,
} from "../../redux/slices/sessionSlice";
import { formatClock, formatTimeUntil } from "../../util/agentUsage";

/** Sent again a minute after the reset, so the agent's own clock agrees */
const RESUME_GRACE_MS = 60_000;
/** Without a reset time from the agent, how long a snooze lasts */
const SNOOZE_MS = 60 * 60_000;
const TICK_MS = 10_000;

/**
 * An installed agent refused the last run for usage: says until when, and
 * can send the message again by itself once the limit resets
 */
export function UsageLimitNotice() {
  const dispatch = useAppDispatch();
  const usageLimit = useAppSelector((state) => state.session.usageLimit);
  const isStreaming = useAppSelector((state) => state.session.isStreaming);
  const resubmitLastMessage = useResubmitLastMessage();
  const [now, setNow] = useState(() => Date.now());
  const resumed = useRef(false);

  useEffect(() => {
    if (!usageLimit) {
      return;
    }
    resumed.current = false;
    const interval = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(interval);
  }, [usageLimit]);

  const resumeAt = usageLimit?.resumeAt;
  // A timer could sleep with the machine, so the clock is checked each tick
  useEffect(() => {
    if (resumeAt === undefined || now < resumeAt || resumed.current) {
      return;
    }
    if (isStreaming) {
      return;
    }
    resumed.current = true;
    dispatch(setUsageLimit(undefined));
    resubmitLastMessage();
  }, [now, resumeAt, isStreaming]);

  if (!usageLimit) {
    return null;
  }

  const { agentName, message, limitedUntil } = usageLimit;
  const hasReset = limitedUntil !== undefined && limitedUntil <= now;
  const retryNow = () => {
    dispatch(setUsageLimit(undefined));
    resubmitLastMessage();
  };

  return (
    <div
      className="aiv-limit aiv-enter mx-2 my-2"
      role="status"
      data-testid="usage-limit-notice"
    >
      <div className="flex items-start gap-2">
        <span className="aiv-limit-lamp mt-1.5" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-foreground m-0 text-sm font-semibold">
            {hasReset
              ? `${agentName}'s limit has reset`
              : `${agentName} is out of usage`}
          </p>
          <p className="text-description m-0 mt-0.5 text-xs">
            {limitedUntil !== undefined && !hasReset
              ? `Resets at ${formatClock(limitedUntil, now)}, in ${formatTimeUntil(limitedUntil, now)}.`
              : hasReset
                ? "Send your message again to carry on."
                : "It didn't say when the limit resets."}
          </p>
          <p
            className="text-description-muted m-0 mt-1 line-clamp-2 text-[11px]"
            title={message}
          >
            {message}
          </p>
        </div>
        <button
          type="button"
          aria-label="Dismiss"
          className="text-description-muted hover:text-foreground cursor-pointer border-none bg-transparent p-0.5"
          onClick={() => dispatch(setUsageLimit(undefined))}
        >
          <XMarkIcon className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        {resumeAt !== undefined ? (
          <>
            <span className="text-description inline-flex items-center gap-2 text-xs">
              <span className="aiv-pips" aria-hidden>
                <i />
                <i />
                <i />
              </span>
              Resuming at {formatClock(resumeAt, now)}
            </span>
            <button
              type="button"
              className="aiv-key aiv-key--wide aiv-key--quiet"
              onClick={() => dispatch(setUsageLimitResume(undefined))}
            >
              Cancel
            </button>
          </>
        ) : hasReset ? null : (
          <button
            type="button"
            className="aiv-key aiv-key--wide aiv-key--send"
            onClick={() =>
              dispatch(
                setUsageLimitResume(
                  limitedUntil !== undefined
                    ? limitedUntil + RESUME_GRACE_MS
                    : Date.now() + SNOOZE_MS,
                ),
              )
            }
          >
            {limitedUntil !== undefined
              ? "Resume when it resets"
              : "Try again in 1 hour"}
          </button>
        )}
        <button
          type="button"
          className={`aiv-key aiv-key--wide ${hasReset ? "aiv-key--send" : "aiv-key--quiet"}`}
          onClick={retryNow}
        >
          <ArrowPathIcon className="h-3 w-3" />
          {hasReset ? "Send again" : "Retry now"}
        </button>
      </div>
    </div>
  );
}
