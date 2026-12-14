/**
 * Aivenue's own surfaces (Midnight, Dark ink, Soft white) replace the editor's
 * colors in dark themes. Light themes keep the editor's surfaces and only take
 * the brand accent; high-contrast themes keep everything from the editor.
 * The colors themselves live in index.css under `body.aiv-dark`.
 */
const DARK_CLASS = "aiv-dark";

function isDarkColor(color: string): boolean | undefined {
  const hex = color.trim().match(/^#([0-9a-f]{6})/i)?.[1];
  const rgb = hex
    ? [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))
    : color
        .match(/rgba?\(([^)]+)\)/)?.[1]
        ?.split(",")
        .slice(0, 3)
        .map((part) => parseFloat(part));
  if (!rgb || rgb.some((value) => Number.isNaN(value))) {
    return undefined;
  }
  const [r, g, b] = rgb as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
}

function prefersDarkSurfaces(body: HTMLElement): boolean {
  const classes = body.classList;
  if (
    classes.contains("vscode-high-contrast") ||
    classes.contains("vscode-high-contrast-light")
  ) {
    return false;
  }
  if (classes.contains("vscode-dark")) {
    return true;
  }
  if (classes.contains("vscode-light")) {
    return false;
  }
  // JetBrains and the browser: judge by the background the IDE sent
  const background = getComputedStyle(body).getPropertyValue(
    "--vscode-editor-background",
  );
  return isDarkColor(background) ?? true;
}

export function syncBrandSurfaces() {
  const body = document.body;
  body.classList.toggle(DARK_CLASS, prefersDarkSurfaces(body));
}

/** Follows the editor when the user switches themes */
export function watchBrandSurfaces() {
  syncBrandSurfaces();
  new MutationObserver(syncBrandSurfaces).observe(document.body, {
    attributes: true,
    attributeFilter: ["class", "style"],
  });
}
