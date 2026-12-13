import { existsSync } from "node:fs";
import { delimiter, join } from "node:path";
import { EXTERNAL_AGENTS } from "./agents.js";
import {
  EXTERNAL_AGENT_PROVIDERS,
  type ExternalAgentProvider,
} from "./types.js";

function isOnPath(command: string): boolean {
  const dirs = (process.env.PATH ?? "").split(delimiter).filter(Boolean);
  const extensions =
    process.platform === "win32"
      ? (process.env.PATHEXT ?? ".EXE;.CMD;.BAT;.COM").split(";")
      : [""];
  return dirs.some((dir) =>
    extensions.some((extension) => existsSync(join(dir, command + extension))),
  );
}

/** External agents whose CLI is on the PATH */
export function findInstalledExternalAgents(): {
  provider: ExternalAgentProvider;
  displayName: string;
}[] {
  return EXTERNAL_AGENT_PROVIDERS.filter((provider) =>
    isOnPath(EXTERNAL_AGENTS[provider].command),
  ).map((provider) => ({
    provider,
    displayName: EXTERNAL_AGENTS[provider].displayName,
  }));
}
