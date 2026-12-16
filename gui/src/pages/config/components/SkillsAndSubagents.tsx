import { ChevronRightIcon } from "@heroicons/react/24/outline";
import type { FoundAgentFile } from "core/protocol/core";
import { useContext, useEffect, useState } from "react";
import { Card } from "../../../components/ui";
import { IdeMessengerContext } from "../../../context/IdeMessenger";
import { useAppSelector } from "../../../redux/hooks";

interface Found {
  skills: FoundAgentFile[];
  subagents: FoundAgentFile[];
}

/** Groups files by the agent whose folder they're in, keeping scan order */
function bySource(files: FoundAgentFile[]): [string, FoundAgentFile[]][] {
  const groups = new Map<string, FoundAgentFile[]>();
  for (const file of files) {
    groups.set(file.source, [...(groups.get(file.source) ?? []), file]);
  }
  return [...groups.entries()];
}

function FileGroup({
  source,
  files,
}: {
  source: string;
  files: FoundAgentFile[];
}) {
  const ideMessenger = useContext(IdeMessengerContext);
  return (
    <details className="group">
      <summary className="hover:bg-list-hover flex cursor-pointer list-none items-center gap-2 rounded px-1 py-1.5 text-sm [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon className="text-description h-3 w-3 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" />
        <span className="flex-1">{source}</span>
        <span className="text-description text-xs tabular-nums">
          {files.length}
        </span>
      </summary>
      <ul className="m-0 mb-1 list-none py-0 pl-6 pr-1">
        {files.map((file) => (
          <li key={file.path}>
            <button
              type="button"
              className="hover:bg-list-hover w-full cursor-pointer rounded border-none bg-transparent px-1 py-1 text-left text-inherit"
              title={`Open ${file.path}`}
              onClick={() => ideMessenger.post("openFile", { path: file.path })}
            >
              <span className="block truncate font-mono text-xs">
                {file.name}
              </span>
              <span className="text-description block truncate text-xs">
                {file.description}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}

function FoundList({
  title,
  files,
  empty,
}: {
  title: string;
  files: FoundAgentFile[];
  empty: string;
}) {
  return (
    <div className="py-2">
      <div className="mb-1 flex items-baseline justify-between px-1">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-description text-xs tabular-nums">
          {files.length}
        </span>
      </div>
      {files.length === 0 ? (
        <p className="text-description m-0 px-1 text-xs">{empty}</p>
      ) : (
        bySource(files).map(([source, group]) => (
          <FileGroup key={source} source={source} files={group} />
        ))
      )}
    </div>
  );
}

/**
 * The skills and sub-agents the agent can use, found in Aivenue's folders and
 * the ones Claude Code, Codex, OpenCode, Mistral Vibe, Pi and Cursor install
 * them in
 */
export function SkillsAndSubagents() {
  const ideMessenger = useContext(IdeMessengerContext);
  const config = useAppSelector((state) => state.config.config);
  const [found, setFound] = useState<Found | undefined>();
  const [error, setError] = useState<string | undefined>();

  // Config reloads when files in these folders change, so rescan then
  useEffect(() => {
    let current = true;
    void ideMessenger
      .request("config/listSkillsAndSubagents", undefined)
      .then((result) => {
        if (!current) {
          return;
        }
        if (result.status === "success") {
          setFound(result.content);
          setError(undefined);
        } else {
          setError(result.error);
        }
      });
    return () => {
      current = false;
    };
  }, [ideMessenger, config]);

  return (
    <Card className="mb-3 py-1">
      {found ? (
        <div className="divide-border divide-x-0 divide-y divide-solid">
          <FoundList
            title="Skills"
            files={found.skills}
            empty="None found. Add a folder with a SKILL.md to .aivenue/skills, or install one for Claude Code, Codex or another agent."
          />
          <FoundList
            title="Sub-agents"
            files={found.subagents}
            empty="None found. Add a markdown file with a description to .aivenue/subagents, or install one for Claude Code, OpenCode or Cursor."
          />
        </div>
      ) : (
        <p className="text-description m-0 py-2 text-xs">
          {error ? `Couldn't look for them: ${error}` : "Looking…"}
        </p>
      )}
    </Card>
  );
}
