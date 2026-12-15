import { useMainEditor } from "../components/mainInput/TipTapEditor";
import { useAppDispatch, useAppSelector } from "../redux/hooks";
import { streamResponseThunk } from "../redux/thunks/streamResponse";

/** Sends the last user message (or tool result) again */
export function useResubmitLastMessage() {
  const dispatch = useAppDispatch();
  const history = useAppSelector((state) => state.session.history);
  const { mainEditor } = useMainEditor();

  return () => {
    let index = -1;
    for (let i = history.length - 1; i >= 0; i--) {
      const role = history[i].message.role;
      if (role === "user" || role === "tool") {
        index = i;
        break;
      }
    }

    if (!mainEditor) {
      console.error("Main editor not found, cannot resubmit message.");
      return false;
    }

    const editorState =
      index === -1 ? mainEditor.getJSON() : history[index].editorState;

    void dispatch(
      streamResponseThunk({
        editorState,
        modifiers: {
          noContext: true,
          useCodebase: false,
        },
        index: index === -1 ? 0 : index,
      }),
    );
    return true;
  };
}
