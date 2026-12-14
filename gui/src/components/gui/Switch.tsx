import { InformationCircleIcon } from "@heroicons/react/24/outline";
import React, { ReactNode } from "react";
import { ToolTip } from "./Tooltip";

type ToggleSwitchProps = {
  isToggled: boolean;
  onToggle: () => void;
  text: string;
  size?: number;
  showIfToggled?: ReactNode;
  disabled?: boolean;
  tooltip?: string;
};

const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  isToggled,
  onToggle,
  text,
  size = 16,
  showIfToggled,
  disabled = false,
  tooltip,
}) => {
  return (
    <div
      className={`flex select-none items-center justify-between gap-3 ${disabled ? "cursor-not-allowed" : "cursor-pointer"}`}
    >
      <span className="truncate-right flex items-center gap-x-1">
        {text}{" "}
        {tooltip && (
          <ToolTip content={tooltip}>
            <InformationCircleIcon className="h-3 w-3" />
          </ToolTip>
        )}
      </span>
      <div className="flex flex-row items-center gap-1">
        {isToggled && !!showIfToggled && showIfToggled}
        <div
          role="switch"
          aria-checked={isToggled}
          aria-label={text}
          tabIndex={disabled ? -1 : 0}
          className={`relative flex items-center rounded-full border border-solid transition-colors duration-200 ${
            isToggled
              ? "bg-primary border-primary"
              : "bg-input border-command-border"
          } ${disabled ? "opacity-50" : ""}`}
          onClick={
            disabled
              ? undefined
              : (e) => {
                  e.stopPropagation();
                  onToggle();
                }
          }
          onKeyDown={(e) => {
            if (!disabled && (e.key === " " || e.key === "Enter")) {
              e.preventDefault();
              onToggle();
            }
          }}
          style={{
            height: size,
            width: size * 1.8,
          }}
        >
          <div
            className={`absolute rounded-full shadow-sm transition-all duration-200 ${
              isToggled ? "bg-primary-foreground" : "bg-description-muted"
            }`}
            style={{
              height: size - 6,
              width: size - 6,
              left: isToggled ? size * 1.8 - size + 2 : 2,
            }}
          />
        </div>
      </div>
    </div>
  );
};

export default ToggleSwitch;
