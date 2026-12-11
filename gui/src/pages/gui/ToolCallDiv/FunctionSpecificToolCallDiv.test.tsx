import { render, screen } from "@testing-library/react";
import { ToolCallState } from "core";
import { BuiltInToolNames } from "core/tools/builtIn";
import { describe, expect, it, vi } from "vitest";
import FunctionSpecificToolCallDiv from "./FunctionSpecificToolCallDiv";

vi.mock("./CreateFile", () => ({
  CreateFile: ({ fileContents }: { fileContents: string }) => (
    <pre data-testid="file-contents">{fileContents}</pre>
  ),
}));

function createFileCall(contents: unknown): ToolCallState {
  return {
    toolCallId: "call-1",
    toolCall: {
      id: "call-1",
      type: "function",
      function: {
        name: BuiltInToolNames.CreateNewFile,
        arguments: JSON.stringify({ filepath: "app/package.json", contents }),
      },
    },
    status: "generated",
    parsedArgs: { filepath: "app/package.json", contents },
  };
}

describe("FunctionSpecificToolCallDiv create_new_file", () => {
  it("shows JSON contents sent as an object as indented text", () => {
    render(
      <FunctionSpecificToolCallDiv
        toolCallState={createFileCall({ name: "app", version: "1.0.0" })}
        historyIndex={0}
      />,
    );
    expect(screen.getByTestId("file-contents").textContent).toBe(
      '{\n  "name": "app",\n  "version": "1.0.0"\n}',
    );
  });

  it("shows string contents unchanged", () => {
    render(
      <FunctionSpecificToolCallDiv
        toolCallState={createFileCall("hello")}
        historyIndex={0}
      />,
    );
    expect(screen.getByTestId("file-contents").textContent).toBe("hello");
  });
});
