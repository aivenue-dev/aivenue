import styled from "styled-components";
import {
  vscBadgeBackground,
  vscCommandCenterInactiveBorder,
  vscForeground,
  vscInputBackground,
  vscInputBorderFocus,
} from "../../..";
import { getFontSize } from "../../../../util";

// The focus edge is the composer's one lit state: accent border and halo
export const InputBoxDiv = styled.div<{}>`
  resize: none;
  font-family: inherit;
  border-radius: 10px;
  padding-bottom: 1px;
  margin: 0;
  height: auto;
  background-color: ${vscInputBackground};
  color: ${vscForeground};

  border: 1px solid ${vscCommandCenterInactiveBorder};
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12);
  transition:
    border-color 0.18s cubic-bezier(0.16, 1, 0.3, 1),
    box-shadow 0.18s cubic-bezier(0.16, 1, 0.3, 1);
  &:focus-within {
    border-color: ${vscInputBorderFocus};
    box-shadow:
      0 0 0 3px color-mix(in srgb, ${vscInputBorderFocus} 18%, transparent),
      0 1px 2px rgba(0, 0, 0, 0.12);
  }

  outline: none;
  font-size: ${getFontSize()}px;

  &:focus {
    outline: none;
  }

  display: flex;
  flex-direction: column;
`;

export const HoverDiv = styled.div`
  position: absolute;
  width: 100%;
  height: 100%;
  top: 0;
  left: 0;
  opacity: 0.5;
  background-color: ${vscBadgeBackground};
  color: ${vscForeground};
  display: flex;
  align-items: center;
  justify-content: center;
`;

export const HoverTextDiv = styled.div`
  position: absolute;
  width: 100%;
  height: 100%;
  top: 0;
  left: 0;
  color: ${vscForeground};
  display: flex;
  align-items: center;
  justify-content: center;
`;
