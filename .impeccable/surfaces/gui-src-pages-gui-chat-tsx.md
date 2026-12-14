---
version: 1
slug: "gui-src-pages-gui-chat-tsx"
primary_target: "gui/src/pages/gui/Chat.tsx"
related_targets: ["gui/src/pages/config"]
---

## Scope

The webview GUI shared by the VS Code and JetBrains extensions: chat panel and composer, settings pages, dialogs and onboarding. Mode: Operate. The CLI is out of scope.

## Audience and task

A developer in a narrow side panel next to their code, for hours: ask, watch an agent work, review edits, switch models and agents. Success: they find the composer, the model and the conversation before they notice the styling.

## Direction contract

THESIS: The panel is a quiet Midnight room where only live work is lit. It refuses the category default of a toolbar-heavy panel with the input pinned at the top and blue IDE accents everywhere.

OWN-WORLD: Dark themes: Midnight #190E17 ground, Dark ink #29151E raised surfaces (composer, cards, menus), Soft white #F7EDF1 text with tinted, never gray, secondary text, hairline borders of Soft white at low alpha. Light themes: the editor's own ground with Soft white tints and Ruby #A90E38 text accents. Accent: Neon crimson #FF536F on dark, Ruby on light; Electric rose #FF7188 for hover. System UI type, 13px base, one weight step for headings. Radius 10px on the composer and cards, 6px on controls.

STORY: The developer opens the panel, sees one line about what Aivenue can reach (their agents, their models) and the composer at the bottom; types, watches the reply stream, and sees agent and tool activity as compact lines, never boxes inside boxes.

FIRST VIEWPORT: Empty chat: the Aivenue mark and one sentence centred in the upper-middle third; below it, a short list of the last session and starters as quiet text rows. Composer docked at the bottom edge, full width minus 8px gutters: text area on top, a bottom row with mode and model as borderless chips at left, a round send button at right. Settings: left rail of icon + text items, active item marked by a crimson-tinted row and an accent icon (amended: the craft floor bans colored side borders on list items). The slim row above the composer (assistant/config selector and the rules, tools and models toggles) stays as the composer's top edge (amended: it is the only entry point to config, tools and rules; it stays borderless and ink).

FORM: Signature move: live work is the only thing lit. The composer's focus edge, the send/stop button, the streaming caret and a running tool line glow in the accent; everything idle stays ink. Pinned direction from the brief (palette and the Claude Code panel reference), so no seed key: concept-seed was not run because the brief pinned the direction.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
