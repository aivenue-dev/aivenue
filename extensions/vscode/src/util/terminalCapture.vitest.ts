import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  terminals: [] as any[],
  endListeners: [] as ((e: any) => void)[],
  shellIntegration: true,
}));

vi.mock("vscode", () => ({
  window: {
    get terminals() {
      return state.terminals;
    },
    createTerminal: (name: string) => {
      const terminal: any = {
        name,
        exitStatus: undefined,
        show: vi.fn(),
        sendText: vi.fn(),
      };
      if (state.shellIntegration) {
        terminal.shellIntegration = {
          executeCommand: (command: string) => {
            const execution = {
              read: async function* () {
                yield `\x1b]633;C\x07\x1b[32m${command} ran\x1b[0m\r\n`;
              },
            };
            setTimeout(() => {
              state.endListeners.forEach((l) => l({ execution, exitCode: 3 }));
            }, 5);
            return execution;
          },
        };
      }
      state.terminals.push(terminal);
      return terminal;
    },
    onDidChangeTerminalShellIntegration: () => ({ dispose: () => {} }),
    onDidEndTerminalShellExecution: (listener: (e: any) => void) => {
      state.endListeners.push(listener);
      return {
        dispose: () => {
          state.endListeners = state.endListeners.filter((l) => l !== listener);
        },
      };
    },
  },
}));

import {
  runCommandAndCaptureOutput,
  stripTerminalEscapes,
} from "./terminalCapture";

describe("terminalCapture", () => {
  beforeEach(() => {
    state.terminals = [];
    state.endListeners = [];
    state.shellIntegration = true;
  });

  it("strips color, OSC and carriage-return sequences", () => {
    expect(
      stripTerminalEscapes("\x1b]633;A\x07\x1b[1;31mred\x1b[0m\r\nnext\r"),
    ).toBe("red\nnext");
  });

  it("returns the output and exit code of a command", async () => {
    const result = await runCommandAndCaptureOutput("make", 2000);
    expect(result).toEqual({
      output: "make ran\n",
      exitCode: 3,
      timedOut: false,
    });
  });

  it("runs the command but returns undefined without shell integration", async () => {
    state.shellIntegration = false;
    const result = await runCommandAndCaptureOutput("make", 2000);
    expect(result).toBeUndefined();
    expect(state.terminals[0].sendText).toHaveBeenCalledWith("make", true);
  }, 10000);

  it("does not reuse a terminal still running a command", async () => {
    const first = runCommandAndCaptureOutput("a", 2000);
    const second = runCommandAndCaptureOutput("b", 2000);
    await Promise.all([first, second]);
    expect(state.terminals).toHaveLength(2);
    await runCommandAndCaptureOutput("c", 2000);
    expect(state.terminals).toHaveLength(2);
  });
});
