import { describe, expect, it, vi } from "vitest";

const themeDir = vi.hoisted(() => {
  // vi.mock below is hoisted, so the theme file must exist before it runs
  const fs = require("fs");
  const os = require("os");
  const path = require("path");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "theme-"));
  fs.writeFileSync(
    path.join(dir, "odd.json"),
    JSON.stringify({
      name: "Odd",
      tokenColors: [{ scope: "comment", settings: { foreground: "#888888" } }],
    }),
  );
  return dir;
});

vi.mock("vscode", () => ({
  ColorThemeKind: { Light: 1, Dark: 2, HighContrast: 3, HighContrastLight: 4 },
  window: { activeColorTheme: { kind: 2 } },
  workspace: {
    getConfiguration: () => ({
      get: (key: string) =>
        key === "workbench.colorTheme" ? "Odd" : undefined,
    }),
  },
  extensions: {
    all: [
      {
        extensionPath: themeDir,
        packageJSON: {
          contributes: {
            themes: [{ id: "Odd", label: "Odd", path: "odd.json" }],
          },
        },
      },
    ],
  },
}));

import { getTheme } from "./getTheme";

describe("getTheme", () => {
  it("gives a theme without a colors map an empty one", () => {
    const theme = getTheme();
    expect(theme).toBeDefined();
    expect(theme!.colors).toEqual({});
  });
});
