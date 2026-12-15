import styled from "styled-components";
import {
  vscBadgeBackground,
  vscCommandCenterInactiveBorder,
  vscForeground,
  vscInputBackground,
  vscInputBorderFocus,
} from "../../..";
import { getFontSize } from "../../../../util";

// The main composer is a cabinet panel on a ledge; focus lights the ledge.
// Sent messages reuse it as a flat chip.
export const InputBoxDiv = styled.div<{ $isMainInput?: boolean }>`
  resize: none;
  font-family: inherit;
  border-radius: 6px;
  padding-bottom: 1px;
  margin: 0;
  height: auto;
  color: ${vscForeground};
  outline: none;
  font-size: ${getFontSize()}px;
  display: flex;
  flex-direction: column;
  border: 1px solid ${vscCommandCenterInactiveBorder};
  transition:
    border-color 120ms ease-out,
    box-shadow 70ms steps(2);

  ${(p) =>
    p.$isMainInput
      ? `
  background-color: ${vscInputBackground};
  box-shadow: 0 3px 0 var(--aiv-ledge, transparent);
  &:focus-within {
    border-color: ${vscInputBorderFocus};
    box-shadow:
      0 3px 0 var(--aiv-ledge-lit, ${vscInputBorderFocus}),
      0 0 0 3px color-mix(in srgb, ${vscInputBorderFocus} 14%, transparent);
  }`
      : `
  background-color: var(--aiv-raised, ${vscInputBackground});
  border-color: transparent;
  &:focus-within {
    border-color: ${vscInputBorderFocus};
  }`}

  &:focus {
    outline: none;
  }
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
