import * as vscode from "vscode";

import type { TerminalCommandResult } from "core";

const AGENT_TERMINAL_NAME = "Aivenue Agent";
const SHELL_INTEGRATION_WAIT_MS = 5000;
const OUTPUT_DRAIN_MS = 500;

// Shell integration (VS Code 1.93+) isn't in the @types/vscode version this
// extension builds against, so it is reached through these minimal types.
interface ShellExecution {
  read(): AsyncIterable<string>;
}
interface ShellIntegration {
  executeCommand(commandLine: string): ShellExecution;
}
interface ShellExecutionEndEvent {
  execution: ShellExecution;
  exitCode: number | undefined;
}
interface ShellIntegrationChangeEvent {
  terminal: vscode.Terminal;
  shellIntegration: ShellIntegration;
}
type ShellApi = {
  onDidChangeTerminalShellIntegration?: vscode.Event<ShellIntegrationChangeEvent>;
  onDidEndTerminalShellExecution?: vscode.Event<ShellExecutionEndEvent>;
};

/** Removes terminal escape sequences (colors, cursor moves, titles). */
export function stripTerminalEscapes(text: string): string {
  return text
    .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, "")
    .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, "")
    .replace(/\x1b[@-Z\\-_]/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "");
}

function getShellIntegration(
  terminal: vscode.Terminal,
): ShellIntegration | undefined {
  return (terminal as any).shellIntegration;
}

function waitForShellIntegration(
  terminal: vscode.Terminal,
  timeoutMs: number,
): Promise<ShellIntegration | undefined> {
  const existing = getShellIntegration(terminal);
  const onChange = (vscode.window as ShellApi)
    .onDidChangeTerminalShellIntegration;
  if (existing || !onChange) {
    return Promise.resolve(existing);
  }
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      listener.dispose();
      resolve(getShellIntegration(terminal));
    }, timeoutMs);
    const listener = onChange((event) => {
      if (event.terminal === terminal) {
        clearTimeout(timer);
        listener.dispose();
        resolve(event.shellIntegration);
      }
    });
  });
}

const busyTerminals = new Set<vscode.Terminal>();

/**
 * The agent gets its own terminals, so its commands never land in one where
 * the user has typed something, and they are created in the window's
 * environment (the remote, for SSH / WSL / containers). A terminal still
 * running a command (one started in the background) is not reused.
 */
function getAgentTerminal(): vscode.Terminal {
  return (
    vscode.window.terminals.find(
      (t) =>
        t.name === AGENT_TERMINAL_NAME &&
        t.exitStatus === undefined &&
        !busyTerminals.has(t),
    ) ?? vscode.window.createTerminal(AGENT_TERMINAL_NAME)
  );
}

/**
 * Runs a command in the agent terminal and returns its output and exit
 * code. Returns undefined when the terminal has no shell integration: the
 * command is then still run, but its output can't be read.
 */
export async function runCommandAndCaptureOutput(
  command: string,
  timeoutMs: number,
): Promise<TerminalCommandResult | undefined> {
  const terminal = getAgentTerminal();
  busyTerminals.add(terminal);
  try {
    return await runInTerminal(terminal, command, timeoutMs);
  } finally {
    busyTerminals.delete(terminal);
  }
}

async function runInTerminal(
  terminal: vscode.Terminal,
  command: string,
  timeoutMs: number,
): Promise<TerminalCommandResult | undefined> {
  terminal.show(true);

  const shellIntegration = await waitForShellIntegration(
    terminal,
    SHELL_INTEGRATION_WAIT_MS,
  );
  const onEnd = (vscode.window as ShellApi).onDidEndTerminalShellExecution;
  if (!shellIntegration || !onEnd) {
    terminal.sendText(command, true);
    return undefined;
  }

  const execution = shellIntegration.executeCommand(command);
  let output = "";
  const reading = (async () => {
    for await (const data of execution.read()) {
      output += data;
    }
  })().catch(() => {});

  const ended = await new Promise<ShellExecutionEndEvent | undefined>(
    (resolve) => {
      const timer = setTimeout(() => {
        listener.dispose();
        resolve(undefined);
      }, timeoutMs);
      const listener = onEnd((event) => {
        if (event.execution === execution) {
          clearTimeout(timer);
          listener.dispose();
          resolve(event);
        }
      });
    },
  );

  // Output may still be arriving when the end event fires
  await Promise.race([
    reading,
    new Promise((resolve) => setTimeout(resolve, OUTPUT_DRAIN_MS)),
  ]);

  return {
    output: stripTerminalEscapes(output),
    exitCode: ended?.exitCode,
    timedOut: ended === undefined,
  };
}
