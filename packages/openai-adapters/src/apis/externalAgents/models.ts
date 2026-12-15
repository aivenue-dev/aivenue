import spawn from "cross-spawn";
import { EXTERNAL_AGENTS } from "./agents.js";
import type { ExternalAgentProvider } from "./types.js";

/** A model an external agent can run, as passed to its --model flag */
export interface AgentModel {
  id: string;
  name: string;
}

type ModelList =
  | { models: AgentModel[] }
  | { args: string[]; parse(stdout: string): AgentModel[] };

const MODEL_ID = /^[A-Za-z0-9][\w.:/@-]*$/;

function lines(stdout: string): string[] {
  return stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/** For output with a model id at the start of each line */
export function parseModelLines(stdout: string): AgentModel[] {
  return lines(stdout).flatMap((line) => {
    const id = line.replace(/^[*-]\s*/, "").split(/\s+/)[0];
    return !line.endsWith(":") && MODEL_ID.test(id) ? [{ id, name: id }] : [];
  });
}

const MODEL_LISTS: Record<ExternalAgentProvider, ModelList | undefined> = {
  // Aliases for the latest model of each family
  "claude-code": {
    models: [
      { id: "fable", name: "Fable" },
      { id: "opus", name: "Opus" },
      { id: "sonnet", name: "Sonnet" },
      { id: "haiku", name: "Haiku" },
    ],
  },
  codex: {
    args: ["debug", "models"],
    parse: (stdout) => {
      const { models } = JSON.parse(stdout) as {
        models: {
          slug: string;
          display_name?: string;
          visibility?: string;
          priority?: number;
        }[];
      };
      return models
        .filter((model) => model.visibility !== "hide")
        .sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0))
        .map((model) => ({
          id: model.slug,
          name: model.display_name ?? model.slug,
        }));
    },
  },
  // "Available models:" then one per line, the default marked with *
  "grok-build": {
    args: ["models"],
    parse: (stdout) => {
      const start = stdout.indexOf("Available models:");
      return start === -1 ? [] : parseModelLines(stdout.slice(start));
    },
  },
  // id<TAB>name
  antigravity: {
    args: ["models"],
    parse: (stdout) =>
      lines(stdout).flatMap((line) => {
        const [id, name] = line.split("\t");
        return name && MODEL_ID.test(id) ? [{ id, name: name.trim() }] : [];
      }),
  },
  "mistral-vibe": undefined,
  // provider/model, one per line
  opencode: { args: ["models"], parse: parseModelLines },
  // A table: provider, model, context, ...
  pi: {
    args: ["--list-models"],
    parse: (stdout) => {
      const rows = lines(stdout);
      const header = rows.findIndex((line) => /^provider\s+model\b/.test(line));
      return header === -1
        ? []
        : rows.slice(header + 1).flatMap((line) => {
            const [provider, model] = line.split(/\s+/);
            const id = `${provider}/${model}`;
            return model && MODEL_ID.test(id) ? [{ id, name: id }] : [];
          });
    },
  },
  "muse-code": { args: ["exec", "--list-models"], parse: parseModelLines },
};

/** Reads the output of the agent's model list command */
export function parseAgentModels(
  provider: ExternalAgentProvider,
  stdout: string,
): AgentModel[] {
  const list = MODEL_LISTS[provider];
  return list && "parse" in list ? list.parse(stdout) : [];
}

const LIST_TIMEOUT_MS = 20_000;
const CACHE_MS = 10 * 60_000;
const cache = new Map<string, { at: number; models: Promise<AgentModel[]> }>();

function runForOutput(
  command: string,
  args: string[],
  env: NodeJS.ProcessEnv,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      env,
      stdio: ["ignore", "pipe", "ignore"],
      windowsHide: true,
    });
    let stdout = "";
    const timer = setTimeout(() => child.kill(), LIST_TIMEOUT_MS);
    child.stdout?.on("data", (data: Buffer) => (stdout += data.toString()));
    child.on("error", reject);
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) {
        resolve(stdout);
      } else {
        reject(new Error(`${command} exited with ${code}`));
      }
    });
  });
}

/**
 * The models an installed agent can be run with, asked from its CLI where it
 * can list them. Empty when it can't, e.g. when the user isn't signed in.
 */
export async function listExternalAgentModels(
  provider: ExternalAgentProvider,
  apiKey?: string,
): Promise<AgentModel[]> {
  const list = MODEL_LISTS[provider];
  if (!list) {
    return [];
  }
  if ("models" in list) {
    return list.models;
  }
  const key = `${provider}\0${apiKey ?? ""}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_MS) {
    return cached.models;
  }
  const agent = EXTERNAL_AGENTS[provider];
  const env =
    agent.apiKeyEnv && apiKey
      ? { ...process.env, [agent.apiKeyEnv]: apiKey }
      : process.env;
  const models = runForOutput(agent.command, list.args, env)
    .then((stdout) => parseAgentModels(provider, stdout))
    .catch(() => {
      // Ask again next time: the user may sign in meanwhile
      cache.delete(key);
      return [];
    });
  cache.set(key, { at: Date.now(), models });
  return models;
}
