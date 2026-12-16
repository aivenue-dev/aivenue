import {
  BookOpenIcon,
  CheckIcon,
  CodeBracketIcon,
  DocumentTextIcon,
} from "@heroicons/react/24/outline";
import {
  SharedConfigSchema,
  modifyAnyConfigWithSharedConfig,
} from "core/config/sharedConfig";
import {
  CONTEXT_MCP_SERVERS,
  ContextSource,
  PROJECT_RULE_PATH,
} from "core/config/workspace/contextSourceInfo";
import { useContext, useState } from "react";
import { Button, Card } from "../../../components/ui";
import { IdeMessengerContext } from "../../../context/IdeMessenger";
import { useAppDispatch, useAppSelector } from "../../../redux/hooks";
import { updateConfig } from "../../../redux/slices/configSlice";
import { ConfigHeader } from "../components/ConfigHeader";
import { SkillsAndSubagents } from "../components/SkillsAndSubagents";
import { UserSetting } from "../components/UserSetting";
import IndexingProgress from "../features/indexing";
import { DocsSection } from "./DocsSection";

const GUIDE_URL =
  "https://docs.aivenue.dev/guides/codebase-documentation-awareness";

interface SourceInfo {
  source: ContextSource;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  action: string;
}

const SOURCES: SourceInfo[] = [
  {
    source: "projectRule",
    title: "Project overview",
    description: `A rule in ${PROJECT_RULE_PATH} that tells the agent what this project is, how it's laid out and how code is written here. It's sent with every message.`,
    icon: DocumentTextIcon,
    action: "Write one",
  },
  {
    source: "context7",
    title: "Library docs, with Context7",
    description:
      "Up-to-date documentation for public libraries and frameworks, looked up when the agent needs it.",
    icon: BookOpenIcon,
    action: "Add",
  },
  {
    source: "deepwiki",
    title: "Other repositories, with DeepWiki",
    description:
      "Lets the agent read and ask about any public GitHub repository.",
    icon: CodeBracketIcon,
    action: "Add",
  },
];

function ContextSourceRow({
  info,
  added,
}: {
  info: SourceInfo;
  added: boolean;
}) {
  const ideMessenger = useContext(IdeMessengerContext);
  const [adding, setAdding] = useState(false);
  const Icon = info.icon;

  async function add() {
    setAdding(true);
    try {
      await ideMessenger.request("config/addContextSource", {
        source: info.source,
      });
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="flex items-start gap-3 py-3">
      <Icon className="text-description mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium">{info.title}</div>
        <p className="text-description mb-0 mt-1 text-xs">{info.description}</p>
      </div>
      {added && info.source !== "projectRule" ? (
        <span className="text-description flex shrink-0 items-center gap-1 text-xs">
          <CheckIcon className="h-3.5 w-3.5" />
          Added
        </span>
      ) : (
        <Button
          variant={added ? "ghost" : "secondary"}
          className="my-0 shrink-0 py-1.5 text-xs"
          disabled={adding}
          onClick={add}
        >
          {added ? "Edit" : info.action}
        </Button>
      )}
    </div>
  );
}

function LegacyIndexing() {
  const dispatch = useAppDispatch();
  const ideMessenger = useContext(IdeMessengerContext);
  const config = useAppSelector((state) => state.config.config);
  const disableIndexing = config.disableIndexing ?? true;

  function handleUpdate(sharedConfig: SharedConfigSchema) {
    const updatedConfig = modifyAnyConfigWithSharedConfig(config, sharedConfig);
    dispatch(updateConfig(updatedConfig));
    ideMessenger.post("config/updateSharedConfig", sharedConfig);
  }

  return (
    <div className="space-y-6">
      <UserSetting
        title="Codebase indexing"
        type="toggle"
        description={
          <>
            The older way to search the codebase, with @codebase and @docs. It's
            no longer developed, and it uses a lot of memory and CPU on large
            projects.
          </>
        }
        value={!disableIndexing}
        onChange={(value) => handleUpdate({ disableIndexing: !value })}
      />
      {!disableIndexing && (
        <>
          <Card>
            <div className="py-2">
              <IndexingProgress />
            </div>
          </Card>
          <DocsSection />
        </>
      )}
    </div>
  );
}

/**
 * What the agent knows besides the files it reads: a project rule and MCP
 * servers for docs and other repos, which replace codebase indexing
 */
export function IndexingSettingsSection() {
  const config = useAppSelector((state) => state.config.config);

  const mcpNames = new Set(
    (config.mcpServerStatuses ?? []).map((server) => server.name),
  );
  const hasProjectRule = (config.rules ?? []).some((rule) =>
    rule.sourceFile?.replace(/\\/g, "/").endsWith(PROJECT_RULE_PATH),
  );
  const isAdded = (source: ContextSource) =>
    source === "projectRule"
      ? hasProjectRule
      : mcpNames.has(CONTEXT_MCP_SERVERS[source].name);

  return (
    <>
      <ConfigHeader
        title="Context"
        subtext="In Agent and Plan mode, the agent reads and searches your files itself. These give it what isn't in them."
      />

      <Card className="mb-3 py-1">
        <div className="divide-border divide-x-0 divide-y divide-solid">
          {SOURCES.map((info) => (
            <ContextSourceRow
              key={info.source}
              info={info}
              added={isAdded(info.source)}
            />
          ))}
        </div>
      </Card>
      <p className="text-description-muted mb-10 mt-0 text-xs">
        More on giving the agent context in{" "}
        <a
          href={GUIDE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-inherit underline hover:brightness-125"
        >
          the guide
        </a>
        . MCP servers you add here are listed in Tools.
      </p>

      <ConfigHeader
        title="Skills and sub-agents"
        variant="sm"
        subtext="Found in Aivenue's folders and the ones other coding agents install them in. The agent reads a skill when a task calls for it, and hands self-contained tasks to sub-agents, which can read but not edit."
      />
      <SkillsAndSubagents />
      <div className="mb-10" />

      <ConfigHeader title="Legacy" variant="sm" />
      <LegacyIndexing />
    </>
  );
}
