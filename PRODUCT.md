# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Developers working in VS Code or JetBrains, and in the terminal through the `aivenue` CLI, who want an AI coding assistant in their editor. They chat about their code, let an agent edit and run things in the workspace, and use autocomplete and inline edits while they type.

## Product Purpose

Aivenue is an open-source coding assistant, forked from Continue, that runs locally with no telemetry. It chats through the coding agents the developer already pays for (Claude Code, Codex, Mistral Vibe, Grok Build, Antigravity) using their own login, or through self-hosted servers (Ollama, vLLM, LM Studio, llama.cpp and others) and API models. Memory and chat history stay on the developer's machine. Success is a developer choosing it over their agent's own panel because it gives them one place for every model and agent they use, with nothing leaving their machine that they didn't send.

## Positioning

One editor panel for every agent and model the developer already has, local-first and with no tracking. It doesn't resell model access and needs no Aivenue account.

## Operating Context

- Lives in a narrow editor side panel (often 300 to 450 px wide), next to code, for hours at a time.
- Must follow the editor's light or dark theme; most use is in dark themes.
- The same React GUI is used by the VS Code and JetBrains extensions; the CLI has its own terminal UI.

## Capabilities and Constraints

- Chat, Plan and Agent modes with tool calls, rules, prompts, MCP tools, web search and local memory.
- Installed agents run their own CLI in the workspace; their tool activity is shown in the reply.
- Settings pages: Models, Rules, Tools, Configs, Indexing, user settings and Help.
- No account, sign-in or hub features: they were removed from the fork.

## Brand Commitments

- Name: Aivenue.
- Palette (binding): Ruby #A90E38, Neon crimson #FF536F, Electric rose #FF7188, Midnight #190E17, Dark ink #29151E, Soft white #F7EDF1.
- In dark editor themes the panel uses the brand's own surfaces (Midnight, Dark ink, Soft white); in light editor themes it follows the editor with Soft white tints. Ruby and Neon crimson are the accent in both.
- Direction reference: the Claude Code VS Code panel (quiet empty state, composer docked at the bottom, minimal chrome).

## Evidence on Hand

No logo files, screenshots of the product in use, testimonials or benchmarks exist yet. Don't invent them.

## Product Principles

1. The developer's code and conversation are the content; the panel recedes around them.
2. Nothing leaves the machine unless the developer sent it there; the interface never implies otherwise.
3. Every agent and model is a first-class choice, not an upsell.
4. Dense, keyboard-first and calm: built for hours of use beside an editor.

## Accessibility & Inclusion

Text and controls must meet WCAG AA contrast in both light and dark editor themes, and everything must work from the keyboard.
