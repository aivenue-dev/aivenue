import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../../context/Auth";
import { useAppSelector } from "../../../../redux/hooks";
import { CONFIG_ROUTES } from "../../../../util/navigation";
import { AssistantAndOrgListbox } from "../../../AssistantAndOrgListbox";
import { ToolTip } from "../../../gui/Tooltip";

/**
 * Above the composer when nothing is running: config errors, and the config
 * picker when there is more than one config. Rules, tools and models are in
 * Settings.
 */
export function BlockSettingsTopToolbar() {
  const navigate = useNavigate();
  const { profiles } = useAuth();
  const configError = useAppSelector((store) => store.config.configError);

  const errorCount = configError?.length ?? 0;
  const hasSeveralConfigs = (profiles?.length ?? 0) > 1;

  if (!errorCount && !hasSeveralConfigs) {
    return null;
  }

  return (
    <div className="flex flex-1 items-center justify-between gap-3">
      {errorCount > 0 ? (
        <ToolTip delayShow={500} content="View configuration problems">
          <button
            type="button"
            onClick={() => navigate(CONFIG_ROUTES.CONFIGS)}
            data-testid="block-settings-toolbar-icon-error"
            className="text-warning hover:bg-list-hover flex cursor-pointer items-center gap-1.5 rounded-md border-none bg-transparent px-1.5 py-1 text-xs"
          >
            <ExclamationTriangleIcon
              className="h-3.5 w-3.5 flex-shrink-0"
              aria-hidden="true"
            />
            {errorCount === 1
              ? "1 config problem"
              : `${errorCount} config problems`}
          </button>
        </ToolTip>
      ) : (
        <span />
      )}

      {hasSeveralConfigs && (
        <ToolTip place="top" content="Select Config">
          <div>
            <AssistantAndOrgListbox variant="lump" />
          </div>
        </ToolTip>
      )}
    </div>
  );
}
