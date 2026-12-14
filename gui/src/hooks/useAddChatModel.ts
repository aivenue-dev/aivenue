import type { JSONModelDescription } from "core";
import { useContext } from "react";
import { useAuth } from "../context/Auth";
import { IdeMessengerContext } from "../context/IdeMessenger";

export interface NewChatModel {
  provider: string;
  title: string;
  model: string;
  [key: string]: unknown;
}

/** Adds a model to the local config and makes it the chat model */
export function useAddChatModel() {
  const ideMessenger = useContext(IdeMessengerContext);
  const { selectedProfile } = useAuth();

  return (model: NewChatModel) => {
    // The core fills in what the config needs beyond these
    ideMessenger.post("config/addModel", {
      model: model as unknown as JSONModelDescription,
    });
    ideMessenger.post("config/openProfile", { profileId: "local" });
    if (selectedProfile) {
      ideMessenger.post("config/updateSelectedModel", {
        profileId: selectedProfile.id,
        role: "chat",
        title: model.title,
      });
    }
  };
}
