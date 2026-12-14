import { ChatBubbleLeftIcon } from "@heroicons/react/24/outline";
import { SlashCommandDescWithSource } from "core";

interface ConversationStarterCardProps {
  command: SlashCommandDescWithSource;
  onClick: (command: SlashCommandDescWithSource) => void;
}

export function ConversationStarterCard({
  command,
  onClick,
}: ConversationStarterCardProps) {
  return (
    <button
      type="button"
      className="text-description hover:text-foreground hover:bg-list-hover -mx-2 flex w-[calc(100%+1rem)] cursor-pointer items-start gap-2 rounded-md border-none bg-transparent px-2 py-1.5 text-left"
      onClick={() => onClick(command)}
    >
      <ChatBubbleLeftIcon className="mt-px h-3.5 w-3.5 shrink-0" />
      <span className="min-w-0 text-xs">
        <span className="text-foreground font-medium">{command.name}</span>
        {command.description && (
          <span className="block truncate">{command.description}</span>
        )}
      </span>
    </button>
  );
}
