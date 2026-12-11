import { beforeEach, describe, expect, it, vi } from "vitest";

const listeners = vi.hoisted(
  () => [] as ((e: { document: any; contentChanges: any[] }) => void)[],
);

vi.mock("vscode", () => {
  class Position {
    constructor(
      public line: number,
      public character: number,
    ) {}
    translate(lines: number) {
      return new Position(this.line + lines, this.character);
    }
  }
  class Range {
    constructor(..._args: unknown[]) {}
  }
  return {
    Position,
    Range,
    window: {
      activeTextEditor: undefined,
      visibleTextEditors: [],
      onDidChangeActiveTextEditor: () => ({ dispose: () => {} }),
    },
    workspace: {
      onDidChangeTextDocument: (listener: (e: any) => void) => {
        listeners.push(listener);
        return {
          dispose: () => listeners.splice(listeners.indexOf(listener), 1),
        };
      },
    },
  };
});

vi.mock("./decorations", () => {
  class DecorationManager {
    ranges = [];
    addLines() {}
    applyToNewEditor() {}
  }
  return {
    AddedLineDecorationManager: DecorationManager,
    RemovedLineDecorationManager: DecorationManager,
    belowIndexDecorationType: {},
    indexDecorationType: {},
  };
});

import * as vscode from "vscode";
import type { DiffLine } from "core";
import { VerticalDiffHandler } from "./handler";

const uri = { toString: () => "file:///repo/a.ts" };
const document = {
  uri,
  lineCount: 3,
  lineAt: () => ({ text: "line" }),
  getText: () => "line\nline\nline",
};

function fireChange() {
  for (const listener of [...listeners]) {
    listener({ document, contentChanges: [{ text: "x" }] });
  }
}

function makeHandler() {
  const editor = {
    document,
    // Like VS Code, the change event arrives before the edit resolves
    edit: vi.fn(async (callback: (builder: any) => void) => {
      callback({ insert() {}, delete() {}, replace() {} });
      fireChange();
      return true;
    }),
    setDecorations() {},
    revealRange() {},
  };
  (vscode.window as any).activeTextEditor = editor;
  const clearForFileUri = vi.fn();
  const handler = new VerticalDiffHandler(
    0,
    2,
    editor as any,
    new Map(),
    clearForFileUri,
    () => {},
    { instant: true, onStatusUpdate: () => {} },
  );
  return { handler, editor, clearForFileUri };
}

describe("VerticalDiffHandler while streaming", () => {
  beforeEach(() => {
    listeners.length = 0;
  });

  it("is not stopped by its own edits", async () => {
    const { handler, editor } = makeHandler();
    async function* lines(): AsyncGenerator<DiffLine> {
      yield { type: "new", line: "a" };
      yield { type: "new", line: "b" };
      throw new Error("end of test stream");
    }

    await expect(handler.run(lines())).rejects.toThrow("end of test stream");
    expect(editor.edit).toHaveBeenCalledTimes(2);
  });

  it("stops and undoes the change when someone else edits the file", async () => {
    const { handler, clearForFileUri } = makeHandler();
    async function* lines(): AsyncGenerator<DiffLine> {
      yield { type: "new", line: "a" };
      fireChange(); // the user types into the file
      yield { type: "new", line: "b" };
    }

    await expect(handler.run(lines())).rejects.toThrow(
      "The file was edited while the change was being written",
    );
    expect(clearForFileUri).toHaveBeenCalledWith("file:///repo/a.ts", false);
    expect(listeners).toHaveLength(0);
  });
});
