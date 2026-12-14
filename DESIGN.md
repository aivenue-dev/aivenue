---
name: Aivenue
description: The webview GUI the VS Code and JetBrains extensions share. A quiet Midnight panel where only live work is lit.
colors:
  ruby: "#A90E38"
  ruby-deep: "#8E0B2F"
  neon-crimson: "#FF536F"
  electric-rose: "#FF7188"
  midnight: "#190E17"
  dark-ink: "#29151E"
  soft-white: "#F7EDF1"
  plum-raised: "#3A1F2B"
  plum-raised-hover: "#48283A"
  code-well: "#120A11"
  odd-row: "#21111A"
  mauve-text: "#C9B8C0"
  mauve-muted: "#A3909A"
  hairline: "rgba(247, 237, 241, 0.09)"
  hairline-control: "rgba(247, 237, 241, 0.12)"
  row-hover: "rgba(247, 237, 241, 0.06)"
  row-active-dark: "rgba(255, 83, 111, 0.16)"
  row-active-light: "rgba(169, 14, 56, 0.1)"
typography:
  headline:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.375
  body:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.3
  label:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.3
  caption:
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 400
rounded:
  control: "6px"
  surface: "10px"
  pill: "9999px"
spacing:
  gutter: "8px"
  row-y: "6px"
  row-x: "8px"
  card-y: "12px"
  card-x: "16px"
components:
  button-primary:
    backgroundColor: "{colors.neon-crimson}"
    textColor: "{colors.midnight}"
    rounded: "{rounded.control}"
    padding: "4px 8px"
  button-primary-hover:
    backgroundColor: "{colors.electric-rose}"
  button-secondary:
    backgroundColor: "{colors.plum-raised}"
    textColor: "{colors.soft-white}"
    rounded: "{rounded.control}"
    padding: "4px 8px"
  button-secondary-hover:
    backgroundColor: "{colors.plum-raised-hover}"
  button-send:
    backgroundColor: "{colors.neon-crimson}"
    textColor: "{colors.midnight}"
    rounded: "{rounded.pill}"
    size: "28px"
  composer:
    backgroundColor: "{colors.dark-ink}"
    textColor: "{colors.soft-white}"
    rounded: "{rounded.surface}"
  card:
    backgroundColor: "{colors.dark-ink}"
    rounded: "{rounded.surface}"
    padding: "12px 16px"
  list-row:
    backgroundColor: "transparent"
    textColor: "{colors.mauve-text}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "6px 8px"
  list-row-active:
    backgroundColor: "{colors.row-active-dark}"
    textColor: "{colors.soft-white}"
  chip-mode:
    backgroundColor: "{colors.row-hover}"
    textColor: "{colors.mauve-text}"
    rounded: "{rounded.control}"
    padding: "2px 8px"
  switch-on:
    backgroundColor: "{colors.neon-crimson}"
    rounded: "{rounded.pill}"
    height: "16px"
    width: "29px"
---

# Design System: Aivenue

## Overview

**Creative North Star: "The Lit Room at Midnight"**

The panel is a quiet Midnight room next to the developer's code, where only live work is lit. Idle chrome stays ink: dark plum surfaces, Soft white text, tinted mauve secondary text, hairline borders. The accent appears only where something is happening or about to happen: the composer's focus edge, the send button once there is something to send, the dot beside a streaming reply, a toggle that is on, the active settings item.

The system is a set of `--aiv-<name>` overrides layered on the editor's own theme. `gui/src/styles/theme.ts` resolves every color as `var(--aiv-<name>, var(--vscode-…, default))`, and `gui/src/styles/brand.ts` puts `aiv-dark` on the body when the editor theme is dark. That gives three regimes. Dark themes get the full brand surfaces. Light themes keep the editor's surfaces and take a Ruby accent. High-contrast themes keep the editor's colors untouched. Density is IDE-native: compact rows, 8px gutters, no boxes inside boxes.

**Key Characteristics:**

- Accent on live work only; everything at rest is ink.
- Brand surfaces in dark themes, editor surfaces plus Ruby in light themes, nothing overridden in high contrast.
- System UI type everywhere, form controls included.
- Two radii: 10px surfaces, 6px controls; round only for send, switches and the live dot.
- Flat, tonal depth; the only halo is the composer's focus ring.

## Colors

A warm, near-black plum world with one crimson voice that changes register between dark and light themes.

### Primary

- **Neon Crimson** (neon-crimson): the dark-theme accent. Primary buttons, the send button, switch tracks when on, focus outlines, the composer focus edge, the live dot, the caret, and the active rail icon. Text on it is Midnight.
- **Electric Rose** (electric-rose): hover for Neon Crimson fills, and link text in dark themes.
- **Ruby** (ruby): the light-theme accent in every role Neon Crimson plays in dark, plus links. Text on it is Soft white. **Ruby Deep** (ruby-deep) is its hover.

### Neutral

- **Midnight** (midnight): the dark-theme ground for the panel and the editor area.
- **Dark Ink** (dark-ink): raised surfaces in dark themes: the composer, cards, inputs, menus.
- **Raised Plum** (plum-raised) / **Raised Plum Hover** (plum-raised-hover): secondary buttons and badges.
- **Code Well** (code-well) and **Odd Row** (odd-row): inline code blocks and striped table rows.
- **Soft White** (soft-white): primary text in dark themes.
- **Mauve Text** (mauve-text) and **Mauve Muted** (mauve-muted): secondary text, and muted text and placeholders. Always tinted, never gray.
- **Hairline** (hairline) for structural borders, **Hairline Control** (hairline-control) for input and composer borders.
- **Row Hover** (row-hover), plus **Row Active** for dark (row-active-dark) and light (row-active-light): the list-row states.

### Named Rules

**The Live Work Rule.** The accent marks only live or armed states: focus, an enabled send with input, streaming, on. A control at rest uses ink and mauve, never the accent.

**The Three Regimes Rule.** New colors are added as `--aiv-<name>` in both brand blocks of `index.css` and read through `varWithFallback`. Never hard-code a hex in a component. High-contrast themes must receive no `--aiv-` values.

**The Tinted Grey Rule.** Secondary text and borders come from Soft white at low alpha or from the mauve tokens. Tailwind grays (`gray-400`/`gray-500`) are not part of the system.

## Typography

**Body Font:** system-ui (with -apple-system, Segoe UI, Roboto, sans-serif)

**Character:** The IDE's own voice. There is no display face, and `button, input, select, textarea { font: inherit }` keeps form controls on it, because Preflight is off.

### Hierarchy

- **Headline** (600, 16px, 1.375): the empty-chat sentence and settings section titles. Headings are one weight step above body, not a size jump.
- **Body** (400, 14px in VS Code and 15px in JetBrains, user-adjustable through `getFontSize()`, 1.3): messages and the composer.
- **Label** (400 or 500, 12px): list rows, starters, rail items, toggle labels. Names inside rows go to 500 and Soft white.
- **Caption** (400, 11px): small buttons and toolbar meta. The composer toolbar runs at the body size minus 2px, and its right-hand meta at minus 3px.

### Named Rules

**The One Step Rule.** Hierarchy comes from weight (400 → 500/600) and from foreground against mauve, not from big sizes. The panel has no display type.

## Layout

The panel is a single column built for a narrow side bar, with breakpoints tuned for the toolbar: 2xs 170px, xs 250px, sm 330px, md 460px, lg 590px. The composer is docked at the bottom with 8px gutters. A slim borderless row sits above it as its top edge: the assistant/config selector and the rules, tools and models toggles. The empty chat centres the signet, one sentence and a short list of text rows (the last chat, then starters) in a 30rem column. Settings uses an icon-plus-label left rail that collapses to icons only, with tooltips, below md. Rows use 6px × 8px padding. Cards use 12px × 16px.

## Elevation & Depth

Flat, with depth carried by tone: Midnight ground, Dark Ink raised, Raised Plum for controls. Only the composer carries a shadow. At rest it has a barely-there contact shadow. On focus it has an accent border and a 3px accent halo at 18% mix. The live dot pulses an accent ring outward and stops under reduced motion.

### Shadow Vocabulary

- **Composer rest** (`box-shadow: 0 1px 2px rgba(0,0,0,0.12)`): seats the composer on the ground.
- **Composer focus** (`box-shadow: 0 0 0 3px color-mix(in srgb, accent 18%, transparent), 0 1px 2px rgba(0,0,0,0.12)`): the composer's one lit state.

### Named Rules

**The Flat Until Focused Rule.** Surfaces never lift on hover. A halo means focus on the composer and nothing else.

## Shapes

Two corner sizes. Surfaces (the composer and cards) use 10px. Controls, rows, chips and buttons use 6px. Full rounding is kept for the send button, switches and the live dot. Borders are 1px hairlines. Keyboard focus is a 1.5px accent outline at 1px offset, and mouse focus shows no outline.

## Components

### Buttons

- **Shape:** gently rounded controls (6px). The icon variant is a circle.
- **Primary:** accent fill with Midnight text (Soft white on Ruby in light themes), padding 4px × 8px at 14px, or 2px × 6px at 11px for small. Disabled buttons use the input fill with description text at 50% opacity.
- **Hover / Focus:** hover moves the fill to Electric Rose (Ruby Deep in light), with a 200ms transition. Focus uses the global focus outline.
- **Secondary / Outline / Ghost:** Secondary uses a Raised Plum fill. Outline has a description-colored border on transparent. Ghost picks up the input fill on hover.

### Send Button (signature)

A 28px circle at the composer's bottom-right. It stays muted (Mauve Muted on a 16% mix of currentColor) while the editor is empty, and turns to the accent fill once there is input. Secondary inputs use the Raised Plum fill.

### Composer (signature)

A Dark Ink surface (10px radius) with a Hairline Control border. The text area sits on top. The bottom row holds mode and model as borderless chips at left and the send button at right. The focus edge is described under Elevation & Depth.

### Chips (mode / model)

- **Style:** no border, Row Hover fill, mauve text that turns Soft white on hover, 500 weight, 6px radius.

### Cards / Containers

- **Corner Style:** 10px.
- **Background:** Dark Ink in dark themes, the editor's input background in light themes.
- **Border:** 1px hairline. **Internal Padding:** 12px × 16px. **Shadow:** none.

### List Rows (starters, last chat, settings rail)

Transparent text rows with a 14px outline icon and 12px label in mauve. Hover gives Soft white text on Row Hover. The active rail item takes the Row Active tint, Soft white 500 text and an accent icon. It has no side border.

### Setup Screen

Shown in place of the chat, without the composer, while no chat model exists. The signet, a 16px heading and one line sit centred above a single hairline-bordered group with one row per vendor (provider logo, name, "Agent or an API key"). A row expands in place to offer the vendor's installed agent first and its API key second. Agents found on the PATH sort to the top and carry a quiet "Installed" mark. The primary button lights only for an agent that is installed or a key that has been typed. Single-colour logos (`*.mono.svg`) are drawn as masks in the text colour so they hold up on Midnight.

### Toggle Switch

A pill whose track is 1.8× its height (16px by default). When off, it has an input fill, a control border and a mauve-muted knob. When on, the track is the accent with a primary-foreground knob, transitioning over 200ms. It has `role="switch"` and works from the keyboard.

### Live Dot (signature)

A 6px accent dot under the streaming reply, pulsing a 7px ring every 1.4s (`cubic-bezier(0.16, 1, 0.3, 1)`). It carries `role="status"` and is static under reduced motion.

## Do's and Don'ts

### Do:

- **Do** route every color through `varWithFallback` and an `--aiv-<name>` token defined in both brand blocks.
- **Do** keep idle controls in ink and mauve, and light them in the accent only when live, armed, focused or on.
- **Do** use 10px for surfaces and 6px for controls, with 8px gutters around the composer.
- **Do** let form controls inherit the system UI font.
- **Do** honor `prefers-reduced-motion` for any looping motion.

### Don't:

- **Don't** put the accent on idle chrome, the send button of an empty composer, or decoration.
- **Don't** override any color in high-contrast themes.
- **Don't** use Tailwind grays or blue IDE accents. Secondary text is mauve and tinted.
- **Don't** nest bordered boxes inside cards or render agent and tool activity as boxes. Activity is compact lines.
- **Don't** mark active list items with colored side borders. Use the Row Active tint and an accent icon.
- **Don't** add uppercase tracked eyebrows or kicker labels above content.
