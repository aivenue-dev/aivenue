import * as vscode from "vscode";

let channel: vscode.OutputChannel | undefined;

function getChannel(): vscode.OutputChannel {
  channel ??= vscode.window.createOutputChannel("Aivenue");
  return channel;
}

/** The "Aivenue" channel in the Output panel; "Aivenue: View Logs" opens it */
export const aivenueLog = {
  error(message: string, error?: unknown) {
    const stack =
      error instanceof Error && error.stack ? `\n${error.stack}` : "";
    getChannel().appendLine(
      `${new Date().toISOString()} [error] ${message}${stack}`,
    );
  },
  show() {
    getChannel().show(true);
  },
};
