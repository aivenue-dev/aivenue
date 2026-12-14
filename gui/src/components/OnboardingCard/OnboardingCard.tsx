import { CheckIcon, ChevronRightIcon } from "@heroicons/react/24/outline";
import { OnboardingModes } from "core/protocol/core";
import { useContext, useEffect, useState } from "react";
import { IdeMessengerContext } from "../../context/IdeMessenger";
import { AddModelForm } from "../../forms/AddModelForm";
import { useAddChatModel } from "../../hooks/useAddChatModel";
import { providers } from "../../pages/AddNewModel/configs/providers";
import { useAppDispatch, useAppSelector } from "../../redux/hooks";
import { setDialogMessage, setShowDialog } from "../../redux/slices/uiSlice";
import { getLocalStorage, setLocalStorage } from "../../util/localStorage";
import AivenueSignet from "../svg/AivenueSignet";
import { ProviderIcon } from "../ProviderIcon";
import { Button } from "../ui";
import { OnboardingLocalTab } from "./components/OnboardingLocalTab";
import { useOnboardingCard } from "./hooks/useOnboardingCard";
import { useSubmitOnboarding } from "./hooks/useSubmitOnboarding";

export interface OnboardingCardState {
  show?: boolean;
  activeTab?: OnboardingModes;
}

interface Vendor {
  id: string;
  title: string;
  icon: string;
  /** The installed agent that reaches this vendor's models */
  agent: string;
  /** The provider an API key is for, when there is one */
  apiProvider?: string;
  /** Shown under the title instead of the agent's name */
  subtitle?: string;
}

const VENDORS: Vendor[] = [
  {
    id: "anthropic",
    title: "Anthropic",
    icon: "anthropic.mono.svg",
    agent: "claude-code",
    apiProvider: "anthropic",
  },
  {
    id: "openai",
    title: "OpenAI",
    icon: "openai.mono.svg",
    agent: "codex",
    apiProvider: "openai",
  },
  {
    id: "google",
    title: "Google",
    icon: "gemini.svg",
    agent: "antigravity",
    apiProvider: "gemini",
  },
  {
    id: "mistral",
    title: "Mistral",
    icon: "mistral.svg",
    agent: "mistral-vibe",
    apiProvider: "mistral",
  },
  {
    id: "xai",
    title: "xAI",
    icon: "xAI.mono.svg",
    agent: "grok-build",
    apiProvider: "xAI",
  },
  { id: "meta", title: "Meta", icon: "muse.svg", agent: "muse-code" },
  {
    id: "opencode",
    title: "OpenCode",
    icon: "opencode.mono.svg",
    agent: "opencode",
    subtitle: "Any model OpenCode is connected to",
  },
  {
    id: "pi",
    title: "Pi",
    icon: "pi.mono.svg",
    agent: "pi",
    subtitle: "Any model Pi is signed in to",
  },
];

const LOCAL = "local";

// The core's onboarding sets these up with chat, autocomplete and embeddings
const ONBOARDING_KEY_PROVIDERS = ["openai", "anthropic", "gemini"];

interface OnboardingCardProps {
  isDialog?: boolean;
}

/**
 * The setup screen shown while no chat model is configured: one row per
 * vendor, each offering its installed agent and, where there is one, an API
 * key
 */
export function OnboardingCard({ isDialog }: OnboardingCardProps) {
  const dispatch = useAppDispatch();
  const ideMessenger = useContext(IdeMessengerContext);
  const { activeTab, close } = useOnboardingCard();
  const hasChatModel = useAppSelector(
    (store) => store.config.config.modelsByRole.chat.length > 0,
  );
  const { submitOnboarding } = useSubmitOnboarding(
    OnboardingModes.API_KEY,
    isDialog,
  );
  const addChatModel = useAddChatModel();

  const [installed, setInstalled] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | undefined>(
    activeTab === OnboardingModes.LOCAL ? LOCAL : undefined,
  );

  if (getLocalStorage("onboardingStatus") === undefined) {
    setLocalStorage("onboardingStatus", "Started");
  }

  useEffect(() => {
    if (activeTab === OnboardingModes.LOCAL) {
      setOpen(LOCAL);
    }
  }, [activeTab]);

  useEffect(() => {
    let cancelled = false;
    void ideMessenger
      .request("externalAgents/installed", undefined)
      .then((result) => {
        if (!cancelled && result.status === "success") {
          setInstalled(new Set(result.content.map((a) => a.provider)));
        }
      })
      .catch(() => {
        // Without an IDE nothing is detected; every option still works
      });
    return () => {
      cancelled = true;
    };
  }, [ideMessenger]);

  function finish() {
    setLocalStorage("onboardingStatus", "Completed");
    close(isDialog);
  }

  function connectAgent(vendor: Vendor) {
    const pkg = providers[vendor.agent]?.packages[0];
    addChatModel({
      provider: vendor.agent,
      model: String(pkg?.params.model ?? "default"),
      title: providers[vendor.agent]?.title ?? vendor.title,
    });
    finish();
  }

  function connectApiKey(vendor: Vendor, apiKey: string) {
    const provider = vendor.apiProvider!;
    if (ONBOARDING_KEY_PROVIDERS.includes(provider)) {
      submitOnboarding(provider, apiKey);
      return;
    }
    const pkg = providers[provider]?.packages[0];
    if (!pkg) {
      return;
    }
    addChatModel({
      ...pkg.params,
      provider,
      model: String(pkg.params.model),
      title: pkg.title,
      apiKey,
    });
    finish();
  }

  function openAllProviders() {
    dispatch(setShowDialog(true));
    dispatch(
      setDialogMessage(
        <AddModelForm
          onDone={() => {
            dispatch(setShowDialog(false));
            finish();
          }}
        />,
      ),
    );
  }

  // Agents already on this computer come first
  const vendors = [...VENDORS].sort(
    (a, b) => Number(installed.has(b.agent)) - Number(installed.has(a.agent)),
  );

  return (
    <div
      data-testid="onboarding-card"
      className="mx-auto flex w-full max-w-[30rem] flex-col px-1 py-6"
    >
      <div className="flex flex-col items-center text-center">
        <AivenueSignet
          width={36}
          height={35}
          className="text-description-muted"
        />
        <h1 className="text-foreground m-0 mt-3 text-base font-semibold">
          Set up a model
        </h1>
        <p className="text-description m-0 mt-1 text-xs leading-relaxed [text-wrap:balance]">
          Chat through a coding agent you already use, with its own sign-in, or
          connect a model with an API key or on your own machine.
        </p>
      </div>

      <div className="border-border mt-5 overflow-hidden rounded-[10px] border border-solid">
        {vendors.map((vendor) => (
          <VendorRow
            key={vendor.id}
            vendor={vendor}
            installed={installed.has(vendor.agent)}
            open={open === vendor.id}
            onToggle={() =>
              setOpen((current) =>
                current === vendor.id ? undefined : vendor.id,
              )
            }
            onUseAgent={() => connectAgent(vendor)}
            onUseApiKey={(apiKey) => connectApiKey(vendor, apiKey)}
            onInstall={() => {
              const url = providers[vendor.agent]?.downloadUrl;
              if (url) {
                ideMessenger.post("openUrl", url);
              }
            }}
            onOpenUrl={(url) => ideMessenger.post("openUrl", url)}
          />
        ))}
        <RowHeader
          title="Local and self-hosted"
          subtitle="Ollama, LM Studio, vLLM, llama.cpp and more"
          icon={<ProviderIcon icon="ollama.mono.svg" className="h-4 w-4" />}
          open={open === LOCAL}
          onToggle={() =>
            setOpen((current) => (current === LOCAL ? undefined : LOCAL))
          }
          testId="onboarding-tab-Local"
        />
        {open === LOCAL && (
          <div className="border-border border-x-0 border-b-0 border-t border-solid px-3 pb-3">
            <OnboardingLocalTab isDialog={isDialog} />
          </div>
        )}
      </div>

      <div className="mt-3 flex items-center justify-center gap-4 text-xs">
        <button
          type="button"
          onClick={openAllProviders}
          className="text-description hover:text-foreground cursor-pointer border-none bg-transparent p-0 underline underline-offset-2"
        >
          All providers
        </button>
        {hasChatModel && !isDialog && (
          <button
            type="button"
            onClick={() => close()}
            className="text-description hover:text-foreground cursor-pointer border-none bg-transparent p-0 underline underline-offset-2"
          >
            Not now
          </button>
        )}
      </div>
    </div>
  );
}

function RowHeader(props: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  badge?: React.ReactNode;
  open: boolean;
  onToggle: () => void;
  testId?: string;
}) {
  return (
    <button
      type="button"
      aria-expanded={props.open}
      onClick={props.onToggle}
      data-testid={props.testId}
      className="hover:bg-list-hover text-foreground border-border flex w-full cursor-pointer items-center gap-3 border-x-0 border-b border-t-0 border-solid bg-transparent px-3 py-2.5 text-left transition-colors duration-150 last:border-b-0"
    >
      <span className="flex h-5 w-5 shrink-0 items-center justify-center">
        {props.icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-center gap-2 text-sm font-medium">
          {props.title}
          {props.badge}
        </span>
        <span className="text-description truncate text-xs">
          {props.subtitle}
        </span>
      </span>
      <ChevronRightIcon
        className={`text-description h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${props.open ? "rotate-90" : ""}`}
      />
    </button>
  );
}

function VendorRow(props: {
  vendor: Vendor;
  installed: boolean;
  open: boolean;
  onToggle: () => void;
  onUseAgent: () => void;
  onUseApiKey: (apiKey: string) => void;
  onInstall: () => void;
  onOpenUrl: (url: string) => void;
}) {
  const { vendor, installed } = props;
  const [apiKey, setApiKey] = useState("");
  const agent = providers[vendor.agent];
  const api = vendor.apiProvider ? providers[vendor.apiProvider] : undefined;
  const agentTitle = agent?.title ?? vendor.agent;

  return (
    <>
      <RowHeader
        title={vendor.title}
        subtitle={
          vendor.subtitle ?? (api ? `${agentTitle} or an API key` : agentTitle)
        }
        icon={<ProviderIcon icon={vendor.icon} className="h-4 w-4" />}
        badge={
          installed ? (
            <span className="text-description inline-flex items-center gap-0.5 text-[11px] font-normal">
              <CheckIcon className="h-3 w-3" />
              Installed
            </span>
          ) : undefined
        }
        open={props.open}
        onToggle={props.onToggle}
        testId={`onboarding-vendor-${vendor.id}`}
      />
      {props.open && (
        <div className="border-border flex flex-col gap-3 border-x-0 border-b border-t-0 border-solid px-3 pb-3 pt-1">
          <div className="flex flex-col gap-1.5">
            <p className="text-description m-0 text-xs">
              {installed
                ? `${agentTitle} is installed. It runs with its own sign-in and tools, so no key is needed.`
                : `Runs your own ${agentTitle} with its sign-in, so no key is needed. It wasn't found on this computer.`}
            </p>
            <div className="flex gap-2">
              <Button
                variant={installed ? "primary" : "secondary"}
                onClick={props.onUseAgent}
                className="my-0 flex-1 py-1.5 text-xs"
              >
                Use {agentTitle}
              </Button>
              {!installed && (
                <Button
                  variant="ghost"
                  onClick={props.onInstall}
                  className="my-0 flex-1 py-1.5 text-xs"
                >
                  Install {agentTitle}
                </Button>
              )}
            </div>
          </div>

          {api && (
            <form
              className="flex flex-col gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                if (apiKey.trim()) {
                  props.onUseApiKey(apiKey.trim());
                }
              }}
            >
              <label
                htmlFor={`api-key-${vendor.id}`}
                className="text-description text-xs"
              >
                Or use an API key
              </label>
              <div className="flex gap-2">
                <input
                  id={`api-key-${vendor.id}`}
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={`${api.title} API key`}
                  autoComplete="off"
                  className="bg-input text-input-foreground placeholder:text-input-placeholder border-input-border focus:border-accent min-w-0 flex-1 rounded-md border border-solid px-2 py-1.5 text-xs outline-none"
                />
                <Button
                  type="submit"
                  variant={apiKey.trim() ? "primary" : "secondary"}
                  disabled={!apiKey.trim()}
                  className="my-0 py-1.5 text-xs"
                >
                  Connect
                </Button>
              </div>
              {api.apiKeyUrl && (
                <button
                  type="button"
                  onClick={() => props.onOpenUrl(api.apiKeyUrl!)}
                  className="text-description hover:text-link cursor-pointer self-start border-none bg-transparent p-0 text-xs underline underline-offset-2"
                >
                  Get your {api.title} API key
                </button>
              )}
            </form>
          )}
        </div>
      )}
    </>
  );
}
