import { beforeEach, describe, expect, it, vi } from "vitest";

const vscodeMock = vi.hoisted(() => ({
  window: {
    activeTextEditor: undefined as unknown,
    showErrorMessage: vi.fn(),
  },
}));

vi.mock("vscode", () => vscodeMock);
vi.mock("../diff/vertical/manager", () => ({ VerticalDiffManager: class {} }));
vi.mock("../VsCodeIde", () => ({ VsCodeIde: class {} }));
vi.mock("../webviewProtocol", () => ({ VsCodeWebviewProtocol: class {} }));

import { ApplyManager } from "./ApplyManager";

function editorWith(text: string) {
  return {
    document: {
      getText: () => text,
      uri: { toString: () => "file:///repo/a.ts" },
    },
  };
}

function applyManager(config: unknown) {
  const ide = {
    fileExists: vi.fn().mockResolvedValue(true),
    openFile: vi.fn().mockResolvedValue(undefined),
    writeFile: vi.fn(),
  };
  const webviewProtocol = { request: vi.fn().mockResolvedValue(undefined) };
  const configHandler = { loadConfig: vi.fn().mockResolvedValue({ config }) };
  return new ApplyManager(
    ide as any,
    webviewProtocol as any,
    {} as any,
    configHandler as any,
  );
}

const payload = {
  streamId: "stream-1",
  filepath: "file:///repo/a.ts",
  text: "const a = 2;",
  toolCallId: "call-1",
};

describe("ApplyManager failures reach the tool call", () => {
  beforeEach(() => {
    vscodeMock.window.activeTextEditor = undefined;
  });

  it("throws when there is no editor to apply to", async () => {
    await expect(applyManager({}).applyToFile(payload)).rejects.toThrow(
      "No active editor",
    );
  });

  it("throws when the config did not load", async () => {
    vscodeMock.window.activeTextEditor = editorWith("const a = 1;");
    await expect(applyManager(undefined).applyToFile(payload)).rejects.toThrow(
      "Config not loaded",
    );
  });

  it("throws when no apply or chat model is selected", async () => {
    vscodeMock.window.activeTextEditor = editorWith("const a = 1;");
    await expect(
      applyManager({ selectedModelByRole: {} }).applyToFile(payload),
    ).rejects.toThrow('No model with roles "apply" or "chat"');
  });
});
