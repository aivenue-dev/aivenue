import { HTMLInputTypeAttribute } from "react";
import { ModelProviderTags } from "../../../components/modelSelection/utils";
import { completionParamsInputs } from "./completionParamsInputs";
import type { ModelPackage } from "./models";
import { models } from "./models";

export interface InputDescriptor {
  inputType: HTMLInputTypeAttribute;
  key: string;
  label: string;
  placeholder?: string;
  defaultValue?: string | number;
  min?: number;
  max?: number;
  step?: number;
  options?: string[];
  required?: boolean;
  description?: string;
  [key: string]: any;
}

export interface ProviderInfo {
  title: string;
  icon?: string;
  provider: string;
  description: string;
  longDescription?: string;
  tags?: ModelProviderTags[];
  packages: ModelPackage[];
  popularPackages?: ModelPackage[];
  params?: any;
  collectInputFor?: InputDescriptor[];
  refPage?: string;
  apiKeyUrl?: string;
  /** Replaces the "create an API key" link under the API key field */
  apiKeyNote?: string;
  downloadUrl?: string;
}

const completionParamsInputsConfigs = Object.values(completionParamsInputs);

const openSourceModels = Object.values(models).filter(
  ({ isOpenSource }) => isOpenSource,
);

export const ollamaStaticModels = Object.values(models).filter(
  ({ providerOptions }) => providerOptions?.includes("ollama"),
);

export const apiBaseInput: InputDescriptor = {
  inputType: "text",
  key: "apiBase",
  label: "API Base",
  placeholder: "e.g. http://localhost:8080",
  required: false,
};

/**
 * Inference servers you run yourself. They all speak the OpenAI API, so the
 * model list is read from the server.
 */
function localServerProvider(options: {
  title: string;
  /** The core provider; most use the generic OpenAI-compatible one */
  provider?: string;
  description: string;
  /** The setup steps, in Markdown */
  setup: string;
  apiBase: string;
  /** Where to find the server's API key, if it always has one */
  apiKeyNote?: string;
  downloadUrl: string;
  icon?: string;
}): ProviderInfo {
  return {
    title: options.title,
    provider: options.provider ?? "openai",
    description: options.description,
    longDescription: `${options.setup}\n\nAivenue reads the model list from the server, so pick **Autodetect** and every model it serves shows up.`,
    icon: options.icon,
    tags: [ModelProviderTags.Local, ModelProviderTags.OpenSource],
    params: { apiBase: options.apiBase },
    collectInputFor: [
      { ...apiBaseInput, defaultValue: options.apiBase, required: true },
      ...completionParamsInputsConfigs,
    ],
    apiKeyUrl: options.downloadUrl,
    apiKeyNote:
      options.apiKeyNote ??
      "Only needed if you started the server with an API key",
    packages: [models.AUTODETECT, ...openSourceModels],
    downloadUrl: options.downloadUrl,
  };
}

/**
 * Coding agents the user installed and signed in to themselves. Aivenue runs
 * the agent in the workspace for each chat message; it never sees the login.
 */
function externalAgentProvider(options: {
  provider: string;
  title: string;
  cli: string;
  signIn: string;
  downloadUrl: string;
  /** Extra setup in the description, e.g. an optional API key */
  note?: string;
  /** Shows an optional API key field linking here */
  apiKeyUrl?: string;
  icon?: string;
  /** The default model's id; "default" lets the agent choose */
  defaultModel?: string;
}): ProviderInfo {
  return {
    title: options.title,
    provider: options.provider,
    icon: options.icon,
    description: `Chat with your own ${options.title}, using its login and tools`,
    longDescription: `Aivenue runs the ${options.title} you installed, signed in with your own account, so no API key is needed.\n1. Install ${options.title} from [here](${options.downloadUrl})\n2. In a terminal, ${options.signIn} once\n3. Add it here. Each message you send runs ${options.title} in your workspace, and its tool activity is shown in the reply.\n\nBy default it may edit files in the workspace but not run other commands without approval. To change that, set \`env.approval\` on the model in your config to \`read-only\` or \`full\`. Agents can only chat, so use another model for autocomplete and edits.${options.note ? `\n\n${options.note}` : ""}`,
    apiKeyUrl: options.apiKeyUrl,
    tags: [ModelProviderTags.InstalledAgent],
    packages: [
      {
        title: options.title,
        description: `${options.title}'s default model`,
        params: {
          model: options.defaultModel ?? "default",
          title: options.title,
        },
        isOpenSource: false,
      },
    ],
    downloadUrl: options.downloadUrl,
  };
}

export const providers: Partial<Record<string, ProviderInfo>> = {
  "claude-code": externalAgentProvider({
    icon: "claude-code.svg",
    provider: "claude-code",
    title: "Claude Code",
    cli: "claude",
    signIn: "run `claude` and sign in with your Claude account",
    downloadUrl: "https://code.claude.com/docs/en/setup",
  }),
  codex: externalAgentProvider({
    icon: "codex.svg",
    provider: "codex",
    title: "Codex",
    cli: "codex",
    signIn: "run `codex` and sign in with ChatGPT",
    downloadUrl: "https://developers.openai.com/codex/cli",
  }),
  "grok-build": externalAgentProvider({
    icon: "grok.mono.svg",
    provider: "grok-build",
    title: "Grok Build",
    cli: "grok",
    signIn: "run `grok` and sign in",
    downloadUrl: "https://docs.x.ai/build/overview",
  }),
  antigravity: externalAgentProvider({
    icon: "antigravity.svg",
    provider: "antigravity",
    title: "Antigravity",
    cli: "agy",
    signIn: "run `agy` and sign in with Google",
    downloadUrl: "https://antigravity.google/docs/cli",
  }),
  "mistral-vibe": externalAgentProvider({
    icon: "mistral.svg",
    provider: "mistral-vibe",
    title: "Mistral Vibe",
    cli: "vibe",
    signIn: "run `vibe` and sign in with your Mistral account",
    downloadUrl: "https://docs.mistral.ai/mistral-vibe/terminal/quickstart",
    note: "Instead of signing in, you can give it a Mistral API key: it's optional, and Vibe's own sign-in is used without one.",
    apiKeyUrl: "https://console.mistral.ai/api-keys",
  }),
  opencode: externalAgentProvider({
    provider: "opencode",
    icon: "opencode.mono.svg",
    title: "OpenCode",
    cli: "opencode",
    signIn: "run `opencode auth login` and connect a provider",
    downloadUrl: "https://opencode.ai/docs/",
    note: "OpenCode can use any model it's connected to. To pick one, set the model to its `provider/model` id, e.g. `anthropic/claude-sonnet-4-5`.",
  }),
  pi: externalAgentProvider({
    provider: "pi",
    icon: "pi.mono.svg",
    title: "Pi",
    cli: "pi",
    signIn: "run `pi auth login <provider>` for the provider you use",
    downloadUrl: "https://pi.dev",
    note: "Pi runs without approval prompts. Read-only gives it only the read and search tools, and the default adds file edits but no shell.",
  }),
  "muse-code": externalAgentProvider({
    provider: "muse-code",
    icon: "muse.svg",
    title: "Muse Code",
    cli: "muse",
    signIn: "run `muse` and sign in with your Meta account",
    downloadUrl: "https://dev.meta.ai/docs/muse-code",
    note: "Instead of signing in, you can give it a Meta API key: it's optional, and Muse Code's own sign-in is used without one.",
    apiKeyUrl: "https://dev.meta.ai",
  }),
  cometapi: {
    title: "CometAPI",
    provider: "cometapi",
    description: "500+ AI Model API,All In One API. Just In CometAPI",
    longDescription:
      "Unified Access to Leading AI Models, see [here](https://www.cometapi.com/?utm_source=continue&utm_medium=integration&utm_campaign=cometapi_integration&utm_content=continue_plugin) for more details.",
    icon: "cometapi.svg",
    tags: [ModelProviderTags.RequiresApiKey],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your CometAPI key",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [
      // GPT, OpenAI family
      models.cometapiGpt5ChatLatest,
      models.cometapiGpt5Mini,
      models.cometapiGpt5,
      models.cometapiChatgpt4oLatest,
      models.cometapiGpt41,
      models.cometapiO4Mini,
      models.cometapiO3Pro,
      // Anthropic Claude family
      models.cometapiClaude45Haiku,
      // Google Gemini family
      models.cometapiGemini25Pro,
      models.cometapiGemini25Flash,
      models.cometapiGemini25FlashLite,
      // xAI Grok family
      models.cometapiGrok40709,
      models.cometapiGrok3,
      models.cometapiGrok3Mini,
      // Deepseek family
      models.cometapiDeepseekV31,
      models.cometapiDeepseekR10528,
      models.cometapiDeepseekChat,
      models.cometapiDeepseekReasoner,
      // Qwen family
      models.cometapiQwen330BA3B,
      models.cometapiQwen3CoderPlus,
      //TODO: Need to wait for the improvement after the upgrade of the cometapi model list interface
      // {
      //   ...models.AUTODETECT,
      //   params: { ...models.AUTODETECT.params, title: "CometAPI" },
      // },
    ],
    apiKeyUrl: "https://api.cometapi.com/console/token",
  },
  openai: {
    title: "OpenAI",
    provider: "openai",
    description: "Use gpt-5.4, gpt-5, or any other OpenAI model",
    longDescription:
      "Use gpt-5.4, gpt-5, or any other OpenAI model. See [here](https://openai.com/product#made-for-developers) to obtain an API key.",
    icon: "openai.mono.svg",
    tags: [ModelProviderTags.RequiresApiKey],
    packages: [
      models.gpt5_4Pro,
      models.gpt5_4,
      models.gpt5_4Mini,
      models.gpt5_2,
      models.gpt5_1,
      models.gpt5,
      models.gpt5Mini,
      models.gpt5Codex,
      models.gpt41,
      models.gpt41Mini,
      models.codexMini,
      models.o3,
      models.o4Mini,
      models.gpt4o,
      models.gpt4omini,
      models.gpt4turbo,
      models.gpt35turbo,
      {
        ...models.AUTODETECT,
        params: {
          ...models.AUTODETECT.params,
          title: "OpenAI",
        },
      },
    ],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your OpenAI API key",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    apiKeyUrl: "https://platform.openai.com/account/api-keys",
  },
  anthropic: {
    title: "Anthropic",
    provider: "anthropic",
    refPage: "anthropicllm",
    description:
      "Anthropic builds state-of-the-art models with large context length and high recall",
    icon: "anthropic.mono.svg",
    tags: [ModelProviderTags.RequiresApiKey],
    longDescription:
      "To get started with Anthropic models, you first need to sign up for the open beta [here](https://claude.ai/login) to obtain an API key.",
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your Anthropic API key",
        required: true,
      },
      ...completionParamsInputsConfigs,
      {
        ...completionParamsInputs.contextLength,
        defaultValue: 100000,
      },
    ],
    packages: [
      models.claude55Opus,
      models.claude55Sonnet,
      models.claude55Haiku,
      models.claude46Opus,
      models.claude46Sonnet,
      models.claude45Haiku,
      models.claude4_5Opus,
    ],
    apiKeyUrl: "https://console.anthropic.com/account/keys",
  },
  openrouter: {
    title: "OpenRouter",
    provider: "openrouter",
    description:
      "OpenRouter provides access to a variety of LLMs including open-source and proprietary models.",
    longDescription: `To get started with OpenRouter, sign up for an account at [openrouter.ai](https://openrouter.ai/) and obtain your API key from the dashboard.`,
    icon: "openrouter.svg",
    tags: [ModelProviderTags.RequiresApiKey],
    refPage: "openrouter",
    apiKeyUrl: "https://openrouter.ai/settings/keys",
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your OpenRouter API key",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [
      {
        title: "Loading models...",
        description: "Fetching available models from OpenRouter",
        params: { model: "placeholder" },
        isOpenSource: false,
      },
    ],
  },

  moonshot: {
    title: "Moonshot",
    provider: "moonshot",
    description: "Use the Moonshot API for LLMs",
    longDescription: `[Visit our documentation](https://docs.aivenue.dev/customize/model-providers/more/moonshot) for information on obtaining an API key.`,
    icon: "moonshot.mono.svg",
    tags: [ModelProviderTags.RequiresApiKey],
    refPage: "moonshot",
    apiKeyUrl: "https://docs.moonshot.cn/docs/getting-started",
    packages: [models.kimiK2, models.kimiK25, models.moonshotChat],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your Moonshot API key",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
  },
  zAI: {
    title: "Z.ai",
    provider: "zAI",
    description: "Use Z.ai's GLM models for chat and coding tasks",
    longDescription:
      "Z.ai (formerly Zhipu AI) provides the GLM family of large language models. Get your API key from the [Z.ai platform](https://z.ai/manage-apikey/apikey-list).",
    icon: "zai.mono.svg",
    tags: [ModelProviderTags.RequiresApiKey],
    packages: [models.glm5, models.glm47, models.glm45],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your Z.ai API key",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    apiKeyUrl: "https://z.ai/manage-apikey/apikey-list",
  },
  "function-network": {
    title: "Function Network",
    provider: "function-network",
    refPage: "function-network",
    description:
      "Run open-source models on Function Network. Private, Affordable User-Owned AI",
    icon: "function-network.png",
    longDescription: `Function Network is a private, affordable user-owned AI platform that allows you to run open-source models. Experience bleeding-edge Generative AI models with limitless scalability, all powered by our distributed inference network.`,
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    params: {
      apiKey: "",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your Function Network API key",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [models.llama31Chat, models.deepseek],
    apiKeyUrl: "https://function.network/join-waitlist",
  },
  ovhcloud: {
    title: "OVHcloud",
    provider: "ovhcloud",
    refPage: "ovhcloud",
    description:
      "OVHcloud AI Endpoints is a serverless inference API that provides access to a curated selection of models (e.g., Llama, Mistral, Qwen, Deepseek). It is designed with security and data privacy in mind and is compliant with GDPR.",
    longDescription: `To get started, create an API key on the OVHcloud [AI Endpoints website](https://endpoints.ai.cloud.ovh.net/). For more information, including pricing, visit the OVHcloud [AI Endpoints product page](https://www.ovhcloud.com/en/public-cloud/ai-endpoints/).`,
    params: {
      apiKey: "",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API key",
        placeholder: "Enter your AI Endpoints API key",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    icon: "ovhcloud.png",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    packages: [
      models.llama318bChat,
      models.llama3170bChat,
      models.llama3370bChat,
      models.codestralMamba,
      models.mistralOs,
      models.mistralNemo,
      models.Qwen25Coder32b,
      models.Qwen3Coder30BA3B,
      models.Qwen25VL72B,
      models.qwen332B,
      models.MistralSmall32,
      models.gptOss20B,
      models.gptOss120B,
      models.deepseekR1DistillLlama70B,
    ],
    apiKeyUrl: "https://endpoints.ai.cloud.ovh.net/",
  },
  scaleway: {
    title: "Scaleway",
    provider: "scaleway",
    refPage: "scaleway",
    description:
      "Use the Scaleway Generative APIs to instantly access leading open models",
    longDescription: `Hosted in European data centers, ideal for developers requiring low latency, full data privacy, and compliance with EU AI Act. You can generate your API key in [Scaleway's console](https://console.scaleway.com/generative-api/models). Get started:\n1. Create an API key [here](https://console.scaleway.com/iam/api-keys/)\n2. Paste below\n3. Select a model preset`,
    params: {
      apiKey: "",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API key",
        placeholder: "Enter your Scaleway API key",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    icon: "scaleway.png",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    packages: [
      models.llama318bChat,
      models.llama3170bChat,
      models.mistralNemo,
      models.Qwen25Coder32b,
    ],
    apiKeyUrl: "https://console.scaleway.com/iam/api-keys",
  },
  azure: {
    title: "Azure OpenAI",
    provider: "azure",
    description:
      "Azure OpenAI Service offers industry-leading coding and language AI models that you can fine-tune to your specific needs for a variety of use cases.",
    longDescription: `[Visit our documentation](https://docs.aivenue.dev/customize/model-providers/top-level/azure) for information on obtaining an API key.

Select the \`GPT-4o\` model below to complete your provider configuration, but note that this will not affect the specific model you need to select when creating your Azure deployment.`,
    icon: "azure.svg",
    tags: [ModelProviderTags.RequiresApiKey],
    refPage: "azure",
    apiKeyUrl:
      "https://azure.microsoft.com/en-us/products/ai-services/openai-service",
    packages: [models.gpt4o],
    params: {
      apiKey: "",
      deployment: "",
      apiBase: "",
      apiVersion: "",
      apiType: "azure",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your Azure OpenAI API key",
        required: true,
      },
      {
        inputType: "text",
        key: "deployment",
        label: "Deployment",
        placeholder: "Enter the deployment name",
        required: true,
      },
      { ...apiBaseInput, required: true },
      {
        inputType: "text",
        key: "apiVersion",
        label: "API Version",
        placeholder: "Enter the API version",
        required: false,
        defaultValue: "2023-07-01-preview",
      },
      ...completionParamsInputsConfigs,
    ],
  },
  mistral: {
    title: "Mistral",
    provider: "mistral",
    description:
      "The Mistral API provides seamless access to their models, including Codestral, Mistral 8x22B, Mistral Large, and more.",
    icon: "mistral.svg",
    longDescription: `To get access to the Mistral API, obtain your API key from [here](https://console.mistral.ai/codestral) for Codestral or the [Mistral platform](https://docs.mistral.ai/) for all other models.`,
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    params: {
      apiKey: "",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your Mistral API key",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [
      models.devstralMedium,
      models.devstralSmall,
      models.magistralMedium,
      models.ministral8b,
      models.codestral,
      models.codestralMamba,
      models.mistralLarge,
      models.mistralSmall,
      models.mistral8x22b,
      models.mistral8x7b,
      models.mistral7b,
    ],
    apiKeyUrl: "https://console.mistral.ai/codestral",
  },
  mimo: {
    title: "Xiaomi Mimo",
    provider: "mimo",
    description: "Use Xiaomi's Mimo models for fast and efficient AI responses",
    longDescription:
      "Xiaomi Mimo provides OpenAI-compatible API access to their language models. Get your API key from the [Xiaomi Mimo Platform](https://platform.xiaomimimo.com/).",
    icon: "mimo.png",
    tags: [ModelProviderTags.RequiresApiKey],
    packages: [models.mimoV2Flash],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your Xiaomi Mimo API key",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    apiKeyUrl: "https://platform.xiaomimimo.com/",
  },
  ollama: {
    title: "Ollama",
    provider: "ollama",
    description:
      "One of the fastest ways to get started with local models on Mac, Linux, or Windows",
    longDescription:
      'To get started with Ollama, follow these steps:\n1. Download from [ollama.ai](https://ollama.ai/download) and open the application\n2. Open a terminal and run `ollama run <MODEL_NAME>`. Example model names are `codellama:7b-instruct` or `llama2:7b-text`. You can find the full list [here](https://ollama.ai/library).\n3. Make sure that the model name used in step 2 is the same as the one in config.json (e.g. `model="codellama:7b-instruct"`)\n4. Once the model has finished downloading, you can start asking questions through Aivenue.',
    icon: "ollama.mono.svg",
    tags: [ModelProviderTags.Local, ModelProviderTags.OpenSource],
    packages: [
      {
        ...models.AUTODETECT,
        params: {
          ...models.AUTODETECT.params,
          title: "Ollama",
        },
      },
      ...ollamaStaticModels,
    ],
    collectInputFor: [
      ...completionParamsInputsConfigs,
      { ...apiBaseInput, defaultValue: "http://localhost:11434" },
    ],
    downloadUrl: "https://ollama.ai/download",
  },
  cohere: {
    title: "Cohere",
    provider: "cohere",
    refPage: "cohere",
    description:
      "Optimized for enterprise generative AI, search and discovery, and advanced retrieval.",
    icon: "cohere.svg",
    tags: [ModelProviderTags.RequiresApiKey],
    longDescription:
      "To use Cohere, visit the [Cohere dashboard](https://dashboard.cohere.com/api-keys) to create an API key.",
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your Cohere API key",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [
      models.commandA032025,
      models.commandR7BArabic022025,
      models.commandR7B122024,
      models.commandRPlus082024,
      models.commandR082024,
      models.commandRPlus042024,
      models.commandR032024,
      models.c4aiAyaVision32B,
      models.c4aiAyaVision8B,
      models.c4aiAyaExpanse32B,
      models.c4aiAyaExpanse8B,
    ],
    apiKeyUrl: "https://docs.cohere.com/v2/docs/rate-limits",
  },
  groq: {
    title: "Groq",
    provider: "groq",
    icon: "groq.mono.svg",
    description:
      "Groq is the fastest LLM provider by a wide margin, using 'LPUs' to serve open-source models at blazing speed.",
    longDescription:
      "To get started with Groq, obtain an API key from their website [here](https://wow.groq.com/).",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your Groq API key",
        required: true,
      },
    ],
    packages: [
      models.llama3170bChat,
      models.llama318bChat,
      {
        ...models.AUTODETECT,
        params: {
          ...models.AUTODETECT.params,
          title: "Groq",
        },
      },
    ],
    apiKeyUrl: "https://console.groq.com/keys",
  },
  minimax: {
    title: "MiniMax",
    provider: "minimax",
    description:
      "MiniMax offers high-performance models with 200K+ context windows at competitive pricing.",
    longDescription:
      "To get started with MiniMax, obtain an API key from the [MiniMax Platform](https://platform.minimax.io).",
    tags: [ModelProviderTags.RequiresApiKey],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your MiniMax API key",
        required: true,
      },
    ],
    packages: [
      models.minimaxM27,
      models.minimaxM27Highspeed,
      models.minimaxM25,
      models.minimaxM25Highspeed,
      {
        ...models.AUTODETECT,
        params: {
          ...models.AUTODETECT.params,
          title: "MiniMax",
        },
      },
    ],
    apiKeyUrl: "https://platform.minimax.io",
  },
  inception: {
    title: "Inception Labs",
    provider: "inception",
    icon: "inception.mono.svg",
    description:
      "Inception Labs provides Mercury 2, a fast diffusion model with 128k context and tool calling.",
    longDescription:
      "To get started with Inception Labs, obtain an API key from the [Inception Labs platform](https://platform.inceptionlabs.ai/). Mercury 2 is OpenAI-compatible and supports chat, tool calling, and structured outputs.",
    tags: [ModelProviderTags.RequiresApiKey],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your Inception Labs API key",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [models.mercury2],
    apiKeyUrl: "https://platform.inceptionlabs.ai/",
  },
  deepseek: {
    title: "DeepSeek",
    provider: "deepseek",
    icon: "deepseek.svg",
    description:
      "DeepSeek provides cheap inference of its DeepSeek Coder v2 and other impressive open-source models.",
    longDescription:
      "To get started with DeepSeek, obtain an API key from their website [here](https://platform.deepseek.com/api_keys).",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your DeepSeek API key",
        required: true,
      },
    ],
    packages: [
      models.deepseekCoderApi,
      models.deepseekChatApi,
      models.deepseekReasonerApi,
    ],
    apiKeyUrl: "https://platform.deepseek.com/api_keys",
  },
  together: {
    title: "TogetherAI",
    provider: "together",
    refPage: "together",
    description:
      "Use the TogetherAI API for extremely fast streaming of open-source models",
    icon: "together.svg",
    longDescription: `Together is a hosted service that provides extremely fast streaming of open-source language models. To get started with Together:\n1. Obtain an API key from [here](https://together.ai)\n2. Paste below\n3. Select a model preset`,
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    params: {
      apiKey: "",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your TogetherAI API key",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [
      models.llama31Chat,
      models.codeLlamaInstruct,
      models.mistralOs,
    ].map((p) => {
      p.params.contextLength = 4096;
      return p;
    }),
    apiKeyUrl: "https://api.together.xyz/settings/api-keys",
  },
  ncompass: {
    title: "nCompass",
    provider: "ncompass",
    refPage: "ncompass",
    description:
      "Use the nCompass API for extremely fast streaming of open-source models",
    icon: "ncompass.png",
    longDescription: `nCompass is an extremely fast inference engine for open-source language models. To get started, obtain an API key from [their console](https://app.ncompass.tech/api-settings).`,
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    params: {
      apiKey: "",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your nCompass API key",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [
      models.llama318bChat,
      models.llama3370bChat,
      models.Qwen25Coder32b,
    ].map((p) => {
      p.params.contextLength = 4096;
      return p;
    }),
    apiKeyUrl: "https://app.ncompass.tech/api-settings",
  },
  novita: {
    title: "NovitaAI",
    provider: "novita",
    refPage: "novita",
    description:
      "Use Novita AI API for extremely fast streaming of open-source models",
    icon: "novita.svg",
    longDescription: `[Novita AI](https://novita.ai?utm_source=github_continuedev&utm_medium=github_readme&utm_campaign=github_link) offers an affordable, reliable, and simple inference platform with scalable [LLM APIs](https://novita.ai/docs/model-api/reference/introduction.html), empowering developers to build AI applications. To get started with Novita AI:\n1. Obtain an API key from [here](https://novita.ai/settings/key-management?utm_source=github_continuedev&utm_medium=github_readme&utm_campaign=github_link)\n2. Paste below\n3. Select a model preset`,
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    params: {
      apiKey: "",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your Novita AI API key",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [
      models.llama318BChat,
      models.mistralChat,
      models.deepseekR1Chat,
      models.deepseekV3Chat,
    ].map((p) => {
      p.params.contextLength = 4096;
      return p;
    }),
    apiKeyUrl:
      "https://novita.ai/settings/key-management?utm_source=github_continuedev&utm_medium=github_readme&utm_campaign=github_link",
  },
  gemini: {
    title: "Google Gemini",
    provider: "gemini",
    refPage: "geminiapi",
    description:
      "Try out Google's state-of-the-art Gemini model from their API.",
    longDescription: `To get started with Google Gemini API, obtain your API key from [here](https://ai.google.dev/tutorials/workspace_auth_quickstart) and paste it below.`,
    icon: "gemini.svg",
    tags: [ModelProviderTags.RequiresApiKey],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your Gemini API key",
        required: true,
      },
    ],
    packages: [
      models.gemini31ProPreview,
      models.gemini3FlashPreview,
      models.gemini31FlashLitePreview,
      models.gemini25Pro,
      models.gemini25Flash,
      models.gemini25FlashLite,
    ],
    apiKeyUrl: "https://aistudio.google.com/app/apikey",
  },
  xAI: {
    title: "xAI",
    provider: "xAI",
    icon: "xAI.mono.svg",
    description:
      "xAI is a company working on building artificial intelligence to accelerate human scientific discovery",
    longDescription:
      "To get started with xAI, obtain an API key from their [console](https://console.x.ai/).",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your xAI API key",
        required: true,
      },
    ],
    packages: [
      models.grokCodeFast1,
      models.grok4Fast,
      models.grok4FastReasoning,
      models.grok4FastNonReasoning,
      models.grok41Fast,
      models.grok41FastReasoning,
      models.grok41FastNonReasoning,
      models.grok4,
      models.grok3,
      models.grok3Fast,
      models.grok3Mini,
    ],
    apiKeyUrl: "https://console.x.ai/",
  },
  lemonade: {
    title: "Lemonade",
    provider: "lemonade",
    description:
      "High-performance local LLM inference with AMD hardware optimization",
    longDescription:
      "Lemonade provides optimized local LLM inference with support for AMD NPU, GPU, and CPU acceleration. Visit [lemonade-server.ai](https://lemonade-server.ai/) for installation and setup instructions. Once the Lemonade server is running, you can begin using Aivenue with your local models.",
    icon: "lemonade.png",
    tags: [ModelProviderTags.Local, ModelProviderTags.OpenSource],
    params: {
      apiBase: "http://localhost:8000/api/v1/",
    },
    packages: [
      {
        ...models.AUTODETECT,
        params: {
          ...models.AUTODETECT.params,
          title: "Lemonade",
        },
      },
      ...openSourceModels,
    ],
    collectInputFor: [
      ...completionParamsInputsConfigs,
      {
        ...apiBaseInput,
        defaultValue: "http://localhost:8000/api/v1/",
        required: true,
      },
    ],
    downloadUrl: "http://lemonade-server.ai",
  },
  lmstudio: {
    title: "LM Studio",
    provider: "lmstudio",
    description:
      "One of the fastest ways to get started with local models on Mac or Windows",
    longDescription:
      "LMStudio provides a professional and well-designed GUI for exploring, configuring, and serving LLMs. It is available on both Mac and Windows. To get started:\n1. Download from [lmstudio.ai](https://lmstudio.ai/) and open the application\n2. Search for and download the desired model from the home screen of LMStudio.\n3. In the left-bar, click the '<->' icon to open the Local Inference Server and press 'Start Server'.\n4. Once your model is loaded and the server has started, you can begin using Aivenue.",
    icon: "lmstudio.mono.svg",
    tags: [ModelProviderTags.Local, ModelProviderTags.OpenSource],
    params: {
      apiBase: "http://localhost:1234/v1/",
    },
    packages: [
      {
        ...models.AUTODETECT,
        params: {
          ...models.AUTODETECT.params,
          title: "LM Studio",
        },
      },
      ...openSourceModels,
    ],
    collectInputFor: [...completionParamsInputsConfigs],
    downloadUrl: "https://lmstudio.ai/",
  },
  llamafile: {
    title: "llamafile",
    provider: "llamafile",
    icon: "llamafile.png",
    description:
      "llamafiles are a self-contained binary to run an open-source LLM",
    longDescription: `To get started with llamafiles, find and download a binary on their [GitHub repo](https://github.com/Mozilla-Ocho/llamafile?tab=readme-ov-file#quickstart). Then run it with the following command:\n\n\`\`\`shell\nchmod +x ./llamafile\n./llamafile\n\`\`\``,
    tags: [ModelProviderTags.Local, ModelProviderTags.OpenSource],
    packages: openSourceModels,
    collectInputFor: [...completionParamsInputsConfigs],
    downloadUrl:
      "https://github.com/Mozilla-Ocho/llamafile?tab=readme-ov-file#quickstart",
  },
  replicate: {
    title: "Replicate",
    provider: "replicate",
    refPage: "replicatellm",
    description: "Use the Replicate API to run open-source models",
    longDescription: `Replicate is a hosted service that makes it easy to run ML models. To get started with Replicate:\n1. Obtain an API key from [here](https://replicate.com)\n2. Paste below\n3. Select a model preset`,
    params: {
      apiKey: "",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your Replicate API key",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    icon: "replicate.mono.svg",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    packages: [
      models.llama3Chat,
      models.codeLlamaInstruct,
      models.wizardCoder,
      models.mistralOs,
    ],
    apiKeyUrl: "https://replicate.com/account/api-tokens",
  },
  "llama.cpp": {
    title: "llama.cpp",
    provider: "llama.cpp",
    refPage: "llamacpp",
    description: "If you are running the llama.cpp server from source",
    longDescription: `llama.cpp comes with a [built-in server](https://github.com/ggerganov/llama.cpp/tree/master/examples/server#llamacppexampleserver) that can be run from source. To do this:

1. Clone the repository with \`git clone https://github.com/ggerganov/llama.cpp\`.
2. \`cd llama.cpp\`
3. Run \`make\` to build the server.
4. Download the model you'd like to use and place it in the \`llama.cpp/models\` directory (the best place to find models is [The Bloke on HuggingFace](https://huggingface.co/TheBloke))
5. Run the llama.cpp server with the command below (replacing with the model you downloaded):

\`\`\`shell
.\\server.exe -c 4096 --host 0.0.0.0 -t 16 --mlock -m models/codellama-7b-instruct.Q8_0.gguf
\`\`\`

After it's up and running, you can start using Aivenue.`,
    icon: "llamacpp.png",
    tags: [ModelProviderTags.Local, ModelProviderTags.OpenSource],
    packages: openSourceModels,
    collectInputFor: [...completionParamsInputsConfigs],
    downloadUrl: "https://github.com/ggerganov/llama.cpp",
  },
  vllm: localServerProvider({
    title: "vLLM",
    provider: "vllm",
    description:
      "High-throughput serving for GPUs, on your machine or a server",
    setup:
      "1. Install vLLM with `pip install vllm`\n2. Start a model, for example `vllm serve Qwen/Qwen3-Coder-30B-A3B-Instruct`\n3. It serves on port 8000 by default",
    apiBase: "http://localhost:8000/v1/",
    downloadUrl:
      "https://docs.vllm.ai/en/latest/getting_started/quickstart.html",
  }),
  sglang: localServerProvider({
    title: "SGLang",
    description: "Fast serving for large and mixture-of-experts models",
    setup:
      "1. Install SGLang with `pip install sglang`\n2. Start a model, for example `python -m sglang.launch_server --model-path Qwen/Qwen3-Coder-30B-A3B-Instruct`\n3. It serves on port 30000 by default",
    apiBase: "http://localhost:30000/v1/",
    downloadUrl: "https://docs.sglang.io/get_started/install.html",
  }),
  unsloth: localServerProvider({
    title: "Unsloth Studio",
    description: "Run the models you fine-tuned in Unsloth Studio",
    setup:
      "1. Install or update Unsloth Studio; older versions don't have the API\n2. Start a model, for example `unsloth run --model unsloth/gemma-4-26B-A4B-it-GGUF:UD-Q4_K_XL`\n3. Paste the endpoint URL and API key it prints below",
    apiBase: "http://localhost:8000/v1/",
    apiKeyNote: "Printed by `unsloth run`, and under Settings → API in Studio",
    downloadUrl: "https://unsloth.ai/docs/basics/api",
  }),
  strata: localServerProvider({
    title: "Strata",
    description: "Large mixture-of-experts models on a single consumer GPU",
    setup:
      "1. Install Strata from its GitHub releases\n2. Start a server, for example `strata launch --model qwen3.8-flash-next-q4 --host 127.0.0.1 --port 8080`\n3. If you started it with `--api-key`, paste that key below",
    apiBase: "http://127.0.0.1:8080/v1/",
    downloadUrl: "https://github.com/Niko1221/Strata",
  }),
  basalt: localServerProvider({
    title: "Basalt",
    description: "Fast local inference built for NVIDIA Blackwell GPUs",
    setup:
      "1. Download Basalt and a `.basalt` model pack from Hugging Face\n2. Set the model path and port in `basalt_config.json`, then run `bin/basalt serve --config basalt_config.json`\n3. Use the port from your config below. If you set `--api-key`, paste that key too",
    apiBase: "http://127.0.0.1:8080/v1/",
    downloadUrl: "https://github.com/jesdga95/basalt",
  }),
  jan: localServerProvider({
    title: "Jan",
    description: "Desktop app that runs models offline",
    setup:
      "1. Install Jan\n2. Go to **Settings → Local API Server**, pick a model and click **Start Server**\n3. It serves on port 1337 by default",
    apiBase: "http://127.0.0.1:1337/v1/",
    downloadUrl: "https://www.jan.ai/",
  }),
  docker: localServerProvider({
    title: "Docker Model Runner",
    provider: "docker",
    description: "Models pulled and run by Docker Desktop",
    setup:
      "1. In Docker Desktop, turn on **Model Runner** and **host-side TCP support**\n2. Pull a model, for example `docker model pull ai/qwen3-coder`\n3. It serves on port 12434 by default",
    apiBase: "http://localhost:12434/engines/v1/",
    downloadUrl: "https://docs.docker.com/ai/model-runner/",
    icon: "docker.png",
  }),
  "openai-aiohttp": {
    title: "Other OpenAI-compatible server",
    provider: "openai",
    description:
      "Any other server that speaks the OpenAI API, such as LocalAI, text-generation-webui or llama-cpp-python",
    longDescription: `If you are using any other OpenAI-compatible API, you can simply enter your server URL. If you still need to set up your model server, you can follow a guide below:

- [text-gen-webui](https://github.com/oobabooga/text-generation-webui/tree/main/extensions/openai#setup--installation)
- [LocalAI](https://localai.io/basics/getting_started/)
- [llama-cpp-python](https://github.com/continuedev/ggml-server-example)
- [FastChat](https://github.com/lm-sys/FastChat/blob/main/docs/openai_api.md)`,
    params: {
      apiBase: "",
    },
    collectInputFor: [
      {
        ...apiBaseInput,
        defaultValue: "http://localhost:8000/v1/",
      },
      ...completionParamsInputsConfigs,
    ],
    icon: "openai.mono.svg",
    tags: [ModelProviderTags.Local, ModelProviderTags.OpenSource],
    packages: [
      {
        ...models.AUTODETECT,
        params: {
          ...models.AUTODETECT.params,
          title: "OpenAI",
        },
      },
      ...openSourceModels,
    ],
  },
  watsonx: {
    title: "IBM watsonx",
    provider: "watsonx",
    refPage: "watsonX",
    description:
      "Explore foundation models from IBM and other third-parties depending on your use case.",
    longDescription: `**watsonx**, developed by IBM, offers a variety of pre-trained AI foundation models that can be used for natural language processing (NLP), computer vision, and speech recognition tasks.

To get started, [register](https://dataplatform.cloud.ibm.com/registration/stepone?context=wx) on watsonx SaaS, create your first project and setup an [API key](https://www.ibm.com/docs/en/mas-cd/continuous-delivery?topic=cli-creating-your-cloud-api-key).`,
    collectInputFor: [
      {
        inputType: "text",
        key: "apiBase",
        label: "watsonx URL",
        placeholder: "e.g. http://us-south.dataplatform.cloud.ibm.com",
        required: true,
      },
      {
        inputType: "text",
        key: "projectId",
        label: "Project ID",
        placeholder: "Enter your project ID",
        required: true,
      },
      {
        inputType: "text",
        key: "apiKey",
        label: "API key",
        placeholder: "Enter your API key (SaaS) or ZenApiKey (Software)",
        required: true,
      },
      {
        inputType: "text",
        key: "apiVersion",
        label: "API version",
        placeholder: "Enter the API Version",
        defaultValue: "2024-03-14",
        required: true,
      },
      {
        inputType: "text",
        key: "deploymentId",
        label: "Deployment ID",
        placeholder: "Enter model deployment ID",
        required: false,
      },
      ...completionParamsInputsConfigs,
    ],
    apiKeyUrl:
      "https://dataplatform.cloud.ibm.com/registration/stepone?context=wx",
    icon: "WatsonX.png",
    tags: [ModelProviderTags.RequiresApiKey],
    packages: [
      models.granite3Instruct8b,
      models.granite3Instruct2b,
      models.graniteCode3b,
      models.graniteCode8b,
      models.graniteCode20b,
      models.graniteCode34b,
      models.graniteChat,
      models.MistralLarge,
      models.MetaLlama3,
    ],
  },
  sambanova: {
    title: "SambaNova",
    provider: "sambanova",
    refPage: "sambanova",
    description: "Use SambaNova Cloud for fast inference performance",
    icon: "sambanova.svg",
    longDescription: `The SambaNova Cloud is a cloud platform for running large open source AI models with the world record performance and zero data retention. You can sign up [here](http://cloud.sambanova.ai?utm_source=continue&utm_medium=external&utm_campaign=cloud_signup)`,
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    params: {
      apiKey: "",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your SambaNova Cloud API key",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [
      models.llama4Maverick,
      models.llama3370BInstruct,
      models.llama33Swallow70BInstruct,
      models.llama318BInstruct,
      models.deepseekR1DistillLlama70B,
      models.deepseekR1,
      models.deepseekV3,
      models.deepseekV31,
      models.qwen332B,
      models.gptOss120b,
    ],
    apiKeyUrl: "https://cloud.sambanova.ai/apis",
  },
  cerebras: {
    title: "Cerebras",
    provider: "cerebras",
    icon: "cerebras.svg",
    description:
      "Cerebras Inference is a custom silicon for fast inference of LLM models.",
    longDescription: "Get your API key [here](https://cloud.cerebras.ai/).",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your Cerebras API key",
        required: true,
      },
    ],
    packages: [
      models.llama3170bChat,
      models.llama318bChat,
      {
        ...models.AUTODETECT,
        params: {
          ...models.AUTODETECT.params,
          title: "Cerebras",
        },
      },
    ],
    apiKeyUrl: "https://cloud.cerebras.ai/",
  },
  vertexai: {
    title: "VertexAI",
    provider: "vertexai",
    description: "Use supported Vertex AI models",
    longDescription:
      "Use the supported Vertex AI models - see [here](https://cloud.google.com/docs/authentication/provide-credentials-adc) to authenticate",
    icon: "vertexai.svg",
    packages: [models.mistralLarge],
    collectInputFor: [
      {
        inputType: "project",
        key: "projectId",
        label: "Project Id",
        placeholder: "Enter your Vertex AI project Id",
        required: true,
      },
      {
        inputType: "region",
        key: "region",
        label: "Region",
        placeholder: "Enter your Vertex AI region",
        required: true,
      },

      ...completionParamsInputsConfigs,
    ],
  },
  askSage: {
    title: "Ask Sage",
    provider: "askSage",
    icon: "ask-sage.png",
    description:
      "The Ask Sage API provides seamless access to LLMs including OpenAI, Anthropic, Meta, Mistral, and more.",
    longDescription: `To get access to the Ask Sage API, obtain your API key from the [Ask Sage platform](https://chat.asksage.ai/) for all other models.`,
    tags: [ModelProviderTags.RequiresApiKey],
    params: {
      apiKey: "",
      apiBase: "https://api.asksage.ai/server/",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your Ask Sage API key",
        required: true,
      },
      {
        inputType: "text",
        key: "apiBase",
        label: "API Base URL",
        placeholder: "Enter your Ask Sage API base URL",
        required: true,
        defaultValue: "https://api.asksage.ai/server/",
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [
      models.asksageclaude45sonnet,
      models.asksageclaude4sonnet,
      models.asksageclaude41opus,
      models.asksageclaude35Sonnet,
      models.asksageclaude37sonnet,
      models.asksageclaude35gov,
      models.asksageclaude37sonnetgov,
      models.asksageclaude4s,
      models.asksageclaude4o,
      models.asksageclaude45sonnetgov,
      models.asksageclaude45opus,
      models.asksageclaude45haiku,
      models.asksagegemini25Pro,
      models.asksagegemini25flash,
      models.asksagegpt5,
      models.asksagegpt5nano,
      models.asksagegpt5mini,
      models.asksagegpt51,
      models.asksagegpt52,
      models.asksagegpt03mini,
      models.asksagegpt4o,
      models.asksagegpt4omini,
      models.asksagegpt4gov,
      models.asksagegpt4ogov,
      models.asksagegpt35,
      models.asksagegpt35gov,
      models.asksagegpt4ominigov,
      models.asksagegpt4,
      models.asksagegpto1,
      models.asksagegpt41,
      models.asksagegpt41mini,
      models.asksagegpt41nano,
      models.asksagegpto3,
      models.asksagegpt04mini,
      models.asksagenovalite,
      models.asksagegroq70b,
      models.asksagegroqllama33,
      models.asksagegroqllama4scout,
      models.asksagegrok4,
    ],
    apiKeyUrl: "https://chat.asksage.ai/",
  },
  nebius: {
    title: "Nebius Token Factory",
    provider: "nebius",
    refPage: "nebius",
    description: "Use the Nebius API to run open-source models",
    longDescription: `To get started with Nebius Token Factory:\n1. Obtain an API key from [here](https://tokenfactory.nebius.com)\n2. Paste below\n3. Select a model preset`,
    params: {
      apiKey: "",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your Nebius Token Factory API key",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    icon: "nebius.mono.svg",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    packages: [
      models.deepseekR1Chat,
      models.deepseekV3Chat,
      models.QwenQwQ_32b_preview,
      models.Qwen25Coder_32b,
      models.llama318bChat,
      models.llama3170bChat,
      models.llama31405bChat,
      models.llama3170bNemotron,
      models.mistral8x7b,
      models.mistral8x22b,
      models.mistralNemo,
      models.phi3mini,
      models.phi3medium,
      models.gemma2_2b,
      models.gemma2_9b,
      models.Qwen2Coder,
      models.deepseekCoder2Lite,
      models.olmo7b,
    ],
    apiKeyUrl: "https://tokenfactory.nebius.com",
  },
  siliconflow: {
    title: "SiliconFlow",
    provider: "siliconflow",
    icon: "siliconflow.svg",
    description: "SiliconFlow provides cheap open-source models.",
    longDescription:
      "To get started with SiliconFlow, obtain an API key from their website [here](https://cloud.siliconflow.cn/account/ak).",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your SiliconFlow API key",
        required: true,
      },
    ],
    packages: [
      models.QwenQwQ_32b_preview,
      models.Qwen25Coder_32b,
      models.Hunyuan_a52b,
      models.Llama31Nemotron_70b,
    ],
    apiKeyUrl: "https://cloud.siliconflow.cn/account/ak",
  },
  tensorix: {
    title: "Tensorix",
    provider: "tensorix",
    description:
      "Tensorix is an OpenAI-compatible API gateway with access to DeepSeek, Llama, Qwen, GLM, and more.",
    longDescription:
      "To get started with Tensorix, create an account and get an API key at [app.tensorix.ai](https://app.tensorix.ai).",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your Tensorix API key",
        required: true,
      },
    ],
    packages: [{ ...models.AUTODETECT }],
    apiKeyUrl: "https://app.tensorix.ai",
  },
  venice: {
    title: "Venice",
    provider: "venice",
    icon: "venice.svg",
    description: "Venice.",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your Venice API key",
        required: true,
      },
    ],
    packages: [{ ...models.AUTODETECT }],
    apiKeyUrl: "https://venice.ai/chat",
  },
  tars: {
    title: "Tetrate Agent Router Service",
    provider: "tars",
    icon: "TetrateAgentRouterService.png",
    description: "TARS API for fast inference with various models",
    tags: [ModelProviderTags.RequiresApiKey],
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your Tetrate Agent Router Service API key",
        required: true,
      },
    ],
    packages: [
      {
        ...models.AUTODETECT,
        params: {
          ...models.AUTODETECT.params,
          title: "TARS",
        },
      },
    ],
    apiKeyUrl: "https://api.router.tetrate.ai/",
  },
  clawrouter: {
    title: "ClawRouter",
    provider: "clawrouter",
    refPage: "clawrouter",
    description:
      "Open-source LLM router that automatically selects the cheapest capable model for each request",
    longDescription: `[ClawRouter](https://github.com/BlockRunAI/ClawRouter) is an open-source LLM router that automatically selects the cheapest capable model for each request based on prompt complexity. It provides 78-96% cost savings on blended inference costs.

To get started:
1. Install ClawRouter: \`npx clawrouter\`
2. The router runs locally at \`http://localhost:1337\`
3. A wallet is auto-generated on first run
4. Select a model preset below

**Payment Options:**
- \`blockrun/free\` — No payment required (free-tier models)
- \`blockrun/eco\` — Economy tier (fund wallet with USDC)
- \`blockrun/auto\` — Full routing (fund wallet with USDC)

Fund your wallet with USDC on Solana or Base. ClawRouter uses x402 micropayments for seamless pay-per-use.`,
    icon: "clawrouter.png",
    tags: [ModelProviderTags.Local, ModelProviderTags.OpenSource],
    packages: [
      models.clawrouterAuto,
      models.clawrouterFree,
      models.clawrouterEco,
      models.clawrouterPremium,
      {
        ...models.AUTODETECT,
        params: {
          ...models.AUTODETECT.params,
          title: "ClawRouter",
        },
      },
    ],
    collectInputFor: [
      {
        ...apiBaseInput,
        defaultValue: "http://localhost:1337/v1/",
      },
      ...completionParamsInputsConfigs,
    ],
    downloadUrl: "https://github.com/BlockRunAI/ClawRouter",
  },
  nous: {
    title: "Nous Research",
    provider: "nous",
    refPage: "nous",
    description:
      "Nous Research provides Hermes models via an OpenAI-compatible API with advanced reasoning capabilities.",
    longDescription:
      "Nous Research offers Hermes models including Hermes 3 and Hermes 4 with strong instruction following and reasoning. Get an API key at [portal.nousresearch.com](https://portal.nousresearch.com).",
    icon: "nous.mono.svg",
    tags: [ModelProviderTags.RequiresApiKey, ModelProviderTags.OpenSource],
    params: {
      apiBase: "https://inference-api.nousresearch.com/v1",
    },
    collectInputFor: [
      {
        inputType: "text",
        key: "apiKey",
        label: "API Key",
        placeholder: "Enter your Nous Research API key",
        required: true,
      },
      ...completionParamsInputsConfigs,
    ],
    packages: [
      models.hermes43_36b,
      models.hermes4_70b,
      models.hermes4_405b,
      models.hermes3Llama31_70b,
      models.hermes3Llama31_405b,
    ],
    apiKeyUrl: "https://portal.nousresearch.com",
  },
};
