import { randomUUID } from "node:crypto";
import { rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import spawn from "cross-spawn";
import type {
  AgentEvent,
  AgentRunOptions,
  ExternalAgentDefinition,
} from "./types.js";

const MAX_STDERR_LENGTH = 4000;

/**
 * Runs one turn of an external agent CLI and yields its events. The process
 * is killed when the signal aborts or the generator is closed early.
 */
export async function* runExternalAgent(
  agent: ExternalAgentDefinition,
  options: AgentRunOptions,
  signal: AbortSignal,
): AsyncGenerator<AgentEvent> {
  if (!agent.promptFile) {
    yield* runAgentProcess(agent, options, signal);
    return;
  }
  const promptFile = join(tmpdir(), `aivenue-prompt-${randomUUID()}.txt`);
  await writeFile(promptFile, options.prompt, "utf8");
  try {
    yield* runAgentProcess(agent, { ...options, promptFile }, signal);
  } finally {
    await rm(promptFile, { force: true });
  }
}

async function* runAgentProcess(
  agent: ExternalAgentDefinition,
  options: AgentRunOptions,
  signal: AbortSignal,
): AsyncGenerator<AgentEvent> {
  // cross-spawn resolves npm .cmd shims on Windows and escapes arguments
  const child = spawn(agent.command, agent.args(options), {
    cwd: options.cwd,
    env:
      agent.apiKeyEnv && options.apiKey
        ? { ...process.env, [agent.apiKeyEnv]: options.apiKey }
        : process.env,
    stdio: ["pipe", "pipe", "pipe"],
    windowsHide: true,
  });

  let stderr = "";
  child.stderr?.on("data", (data: Buffer) => {
    stderr = (stderr + data.toString()).slice(-MAX_STDERR_LENGTH);
  });
  const exited = new Promise<{ code: number | null; error?: Error }>(
    (resolve) => {
      child.on("error", (error) => resolve({ code: null, error }));
      child.on("close", (code) => resolve({ code }));
    },
  );

  const kill = () => {
    if (child.exitCode === null && !child.killed) {
      child.kill();
    }
  };
  signal.addEventListener("abort", kill, { once: true });

  child.stdin?.on("error", () => {
    // The agent may exit before reading stdin; its exit status reports why
  });
  child.stdin?.end(agent.stdin(options));

  const parse = agent.createParser();
  let reportedError = false;
  let ended = false;
  try {
    const lines = createInterface({ input: child.stdout! });
    read: for await (const line of lines) {
      if (!line.trim().startsWith("{")) {
        continue;
      }
      let json: unknown;
      try {
        json = JSON.parse(line);
      } catch {
        continue;
      }
      for (const event of parse(json)) {
        if (event.type === "end") {
          ended = true;
          lines.close();
          kill();
          break read;
        }
        if (event.type === "error") {
          reportedError = true;
        }
        yield event;
      }
    }

    const { code, error } = await exited;
    if (signal.aborted || ended) {
      return;
    }
    if (error) {
      throw (error as NodeJS.ErrnoException).code === "ENOENT"
        ? new Error(
            `${agent.displayName} isn't installed, or "${agent.command}" isn't on your PATH. Install it from ${agent.installUrl} and sign in to it once in a terminal.`,
          )
        : error;
    }
    if (code !== 0 && code !== null && !reportedError) {
      throw new Error(
        `${agent.displayName} exited with code ${code}${stderr.trim() ? `: ${stderr.trim()}` : ""}`,
      );
    }
  } finally {
    signal.removeEventListener("abort", kill);
    kill();
  }
}
