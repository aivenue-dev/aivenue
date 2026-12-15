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
      className="aiv-menu-row"
      onClick={() => onClick(command)}
    >
      <span className="min-w-0 text-xs">
        <span className="text-foreground font-medium">{command.name}</span>
        {command.description && (
          <span className="block truncate">{command.description}</span>
        )}
      </span>
    </button>
  );
}
