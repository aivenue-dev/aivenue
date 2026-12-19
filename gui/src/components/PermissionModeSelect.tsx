import {
  BoltIcon,
  CheckIcon,
  ShieldCheckIcon,
} from "@heroicons/react/24/outline";
import { ChatPermissionMode } from "core";
import { useAppDispatch, useAppSelector } from "../redux/hooks";
import { changePermissionMode } from "../redux/thunks/changePermissionMode";
import { useMainEditor } from "./mainInput/TipTapEditor";
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "./ui";

export function PermissionModeSelect() {
  const dispatch = useAppDispatch();
  const permissionMode = useAppSelector(
    (store) => store.session.permissionMode ?? "default",
  );
  const { mainEditor } = useMainEditor();

  function selectPermissionMode(newMode: ChatPermissionMode) {
    void dispatch(changePermissionMode(newMode));
    mainEditor?.commands.focus();
  }

  const isAllowAll = permissionMode === "allowAll";

  return (
    <Listbox value={permissionMode} onChange={selectPermissionMode}>
      <div className="relative">
        <ListboxButton
          data-testid="permission-mode-select-button"
          aria-label={isAllowAll ? "Allow all" : "Default permissions"}
          className={`text-description gap-0.5 border-none bg-transparent px-1 py-0.5 hover:brightness-125 ${
            isAllowAll ? "text-warning" : ""
          }`}
        >
          {isAllowAll ? (
            <BoltIcon
              className="h-3.5 w-3.5 flex-shrink-0 brightness-200"
              aria-hidden="true"
            />
          ) : (
            <ShieldCheckIcon
              className="h-3.5 w-3.5 flex-shrink-0"
              aria-hidden="true"
            />
          )}
        </ListboxButton>
        <ListboxOptions className="min-w-56 max-w-72">
          <ListboxOption value="default">
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-1.5">
                <ShieldCheckIcon
                  className="h-3 w-3 flex-shrink-0"
                  aria-hidden="true"
                />
                <span>Default permissions</span>
                {permissionMode === "default" && (
                  <CheckIcon className="ml-auto h-3 w-3" />
                )}
              </div>
              <span className="text-description-muted text-2xs">
                Ask when approval settings require it
              </span>
            </div>
          </ListboxOption>
          <ListboxOption value="allowAll">
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-1.5">
                <BoltIcon
                  className="h-3 w-3 flex-shrink-0"
                  aria-hidden="true"
                />
                <span>Allow all</span>
                {permissionMode === "allowAll" && (
                  <CheckIcon className="ml-auto h-3 w-3" />
                )}
              </div>
              <span className="text-description-muted text-2xs">
                Auto-approve pending and new tools and edits in this chat.
                Security checks still apply.
              </span>
            </div>
          </ListboxOption>
        </ListboxOptions>
      </div>
    </Listbox>
  );
}
