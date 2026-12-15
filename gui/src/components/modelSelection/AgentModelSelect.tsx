import { CheckIcon, ChevronDownIcon } from "@heroicons/react/24/outline";
import { useContext, useEffect, useState } from "react";
import { IdeMessengerContext } from "../../context/IdeMessenger";
import { useAppDispatch, useAppSelector } from "../../redux/hooks";
import { selectSelectedChatModel } from "../../redux/slices/configSlice";
import { setAgentModel } from "../../redux/slices/uiSlice";
import { installedAgentName } from "../../util/webSearch";
import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "../ui";

interface AgentModel {
  id: string;
  name: string;
}

const DEFAULT = "";

/**
 * Picks the model an installed agent runs, from the models its own CLI lists.
 * Hidden for other models, and for agents that can't list theirs.
 */
export function AgentModelSelect() {
  const dispatch = useAppDispatch();
  const ideMessenger = useContext(IdeMessengerContext);
  const selectedModel = useAppSelector(selectSelectedChatModel);
  const agentName = installedAgentName(selectedModel);
  const modelTitle = selectedModel?.title;
  const chosen = useAppSelector((state) =>
    modelTitle ? state.ui.agentModels?.[modelTitle] : undefined,
  );
  const [models, setModels] = useState<AgentModel[]>([]);

  useEffect(() => {
    setModels([]);
    if (!agentName || !modelTitle) {
      return;
    }
    let cancelled = false;
    void ideMessenger
      .request("externalAgents/models", { modelTitle })
      .then((result) => {
        if (!cancelled && result.status === "success") {
          setModels(result.content);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [agentName, modelTitle, ideMessenger]);

  if (!agentName || !modelTitle || (!models.length && !chosen)) {
    return null;
  }

  // The configured model, unless it's "default"
  const configured =
    selectedModel?.model && selectedModel.model !== "default"
      ? selectedModel.model
      : undefined;
  const defaultLabel = configured
    ? (models.find((model) => model.id === configured)?.name ?? configured)
    : "Default";
  const label = chosen
    ? (models.find((model) => model.id === chosen)?.name ?? chosen)
    : defaultLabel;

  return (
    <Listbox
      value={chosen ?? DEFAULT}
      onChange={(model: string) =>
        dispatch(setAgentModel({ modelTitle, model: model || undefined }))
      }
    >
      <div className="relative">
        <ListboxButton
          data-testid="agent-model-select-button"
          aria-label={`${agentName} model`}
          className="text-description hover:text-foreground gap-1 border-none px-1 py-0.5 font-medium"
        >
          <span className="line-clamp-1 break-all">{label}</span>
          <ChevronDownIcon className="h-2.5 w-2.5 shrink-0" aria-hidden />
        </ListboxButton>
        <ListboxOptions className="min-w-40 max-w-64">
          <div className="text-description px-2 pb-1 pt-1.5 text-xs font-medium">
            {agentName} model
          </div>
          <div className="no-scrollbar max-h-[300px] overflow-y-auto">
            {[
              {
                id: DEFAULT,
                name: configured ? `Default · ${defaultLabel}` : "Default",
              },
              ...models,
            ].map((model) => {
              const isSelected = (chosen ?? DEFAULT) === model.id;
              return (
                <ListboxOption key={model.id || "default"} value={model.id}>
                  <span className="line-clamp-1">
                    {model.name}
                    {model.id === DEFAULT && configured === undefined && (
                      <span className="text-description-muted ml-1.5">
                        {agentName}'s choice
                      </span>
                    )}
                  </span>
                  <CheckIcon
                    className={`ml-auto h-3 w-3 shrink-0 ${isSelected ? "" : "opacity-0"}`}
                  />
                </ListboxOption>
              );
            })}
          </div>
        </ListboxOptions>
      </div>
    </Listbox>
  );
}
