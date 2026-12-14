import { ToolTip } from "../gui/Tooltip";

interface TabButtonProps {
  label: string;
  icon: React.ReactNode;
  isActive: boolean;
  onClick: () => void;
  tabId?: string;
}

export function TabButton({
  label,
  icon,
  isActive,
  onClick,
  tabId,
}: TabButtonProps) {
  return (
    <ToolTip content={label} place="right" className="text-xs md:!hidden">
      <button
        type="button"
        aria-current={isActive ? "page" : undefined}
        className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-md border-none px-2 py-1.5 text-left text-xs transition-colors duration-150 md:justify-start ${
          isActive
            ? "bg-list-active text-foreground font-medium"
            : "text-description hover:bg-list-hover hover:text-foreground bg-transparent"
        }`}
        onClick={onClick}
        data-testid={tabId ? `tab-${tabId}` : undefined}
      >
        <span className={isActive ? "text-accent flex" : "flex"}>{icon}</span>
        <span className="hidden md:inline">{label}</span>
      </button>
    </ToolTip>
  );
}
