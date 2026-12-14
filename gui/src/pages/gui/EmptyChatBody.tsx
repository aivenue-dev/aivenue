import { ArrowUturnLeftIcon } from "@heroicons/react/24/outline";
import { ConversationStarterCards } from "../../components/ConversationStarters";
import { OnboardingCard } from "../../components/OnboardingCard";
import AivenueSignet from "../../components/svg/AivenueSignet";
import { useAppSelector } from "../../redux/hooks";
import { selectSelectedChatModel } from "../../redux/slices/configSlice";

import { useTranslation } from "../../i18n";

export interface EmptyChatBodyProps {
  showOnboardingCard?: boolean;
  /** Reopens the previous chat when there is one */
  onOpenLastSession?: () => void;
}

export function EmptyChatBody({
  showOnboardingCard,
  onOpenLastSession,
}: EmptyChatBodyProps) {
  const t = useTranslation();
  const model = useAppSelector(selectSelectedChatModel);

  if (showOnboardingCard) {
    return (
      <div className="mx-2 mt-6">
        <OnboardingCard />
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col justify-center px-4 pb-6 pt-10">
      <div className="mx-auto flex w-full max-w-[30rem] flex-col items-center text-center">
        <AivenueSignet
          width={40}
          height={39}
          className="text-description-muted"
        />
        <h1 className="text-foreground m-0 mt-3 text-base font-semibold leading-snug [text-wrap:balance]">
          {model
            ? t(
                "Ask {model} about this codebase, or hand it a change.",
              ).replace("{model}", () => model.title)
            : t(
                "Work with your own agents, like Claude Code or Codex, or any model you connect.",
              )}
        </h1>

        <div className="mt-6 flex w-full flex-col text-left">
          {onOpenLastSession && (
            <button
              type="button"
              onClick={onOpenLastSession}
              className="text-description hover:text-foreground hover:bg-list-hover -mx-2 flex cursor-pointer items-center gap-2 rounded-md border-none bg-transparent px-2 py-1.5 text-left text-xs"
            >
              <ArrowUturnLeftIcon className="h-3.5 w-3.5 shrink-0" />
              {t("Continue the last chat")}
            </button>
          )}
          <ConversationStarterCards />
        </div>
      </div>
    </div>
  );
}
