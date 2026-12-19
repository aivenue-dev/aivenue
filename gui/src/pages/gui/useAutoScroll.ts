import { useEffect, useMemo, useRef } from "react";
import { ChatHistoryItemWithMessageId } from "../../redux/slices/sessionSlice";

const BOTTOM_THRESHOLD = 12;

/**
 * Only reset scroll state when a new user message is added to the chat.
 * We don't want to auto-scroll on new tool response messages.
 */
function getNumUserMsgs(history: ChatHistoryItemWithMessageId[]) {
  return history.filter((msg) => msg.message.role === "user").length;
}

export const useAutoScroll = (
  ref: React.RefObject<HTMLDivElement>,
  history: ChatHistoryItemWithMessageId[],
) => {
  const userHasScrolledRef = useRef(false);
  const isProgrammaticScrollRef = useRef(false);
  const numUserMsgs = useMemo(() => getNumUserMsgs(history), [history]);

  useEffect(() => {
    userHasScrolledRef.current = false;
  }, [numUserMsgs]);

  useEffect(() => {
    const elem = ref.current;
    if (!elem || history.length === 0) return;

    const isAtBottom = () =>
      elem.scrollHeight - elem.scrollTop - elem.clientHeight <=
      BOTTOM_THRESHOLD;

    const scrollToBottom = () => {
      if (userHasScrolledRef.current) return;
      isProgrammaticScrollRef.current = true;
      elem.scrollTop = elem.scrollHeight;
      requestAnimationFrame(() => {
        isProgrammaticScrollRef.current = false;
      });
    };

    const handleScroll = () => {
      if (isProgrammaticScrollRef.current) return;

      /**
       * We stop auto scrolling if a user manually scrolled up.
       * We resume auto scrolling if a user manually scrolled to the bottom.
       */
      userHasScrolledRef.current = !isAtBottom();
    };

    const handleWheel = (event: WheelEvent) => {
      if (event.deltaY < 0) {
        userHasScrolledRef.current = true;
      }
    };

    const resizeObserver = new ResizeObserver(scrollToBottom);
    resizeObserver.observe(elem);

    // Observe direct children, including ones added while streaming
    const observedChildren = new Set<Element>();
    const observeChildren = () => {
      for (const child of Array.from(elem.children)) {
        if (!observedChildren.has(child)) {
          observedChildren.add(child);
          resizeObserver.observe(child);
        }
      }
    };
    observeChildren();

    const mutationObserver = new MutationObserver(() => {
      observeChildren();
      scrollToBottom();
    });
    mutationObserver.observe(elem, { childList: true });

    elem.addEventListener("scroll", handleScroll, { passive: true });
    elem.addEventListener("wheel", handleWheel, { passive: true });

    scrollToBottom();

    return () => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      elem.removeEventListener("scroll", handleScroll);
      elem.removeEventListener("wheel", handleWheel);
    };
  }, [ref, history.length]);
};
