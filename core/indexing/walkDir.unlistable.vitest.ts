import { describe, expect, it, vi } from "vitest";
import { walkDirs } from "./walkDir";

describe("walkDirs with a directory that can't be listed", () => {
  it("walks the rest of the workspace", async () => {
    const tree: Record<string, [string, number][]> = {
      "file:///ws": [
        ["rules.md", 1],
        ["ok", 2],
        ["broken", 2],
      ],
      "file:///ws/ok": [["a.ts", 1]],
    };
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const ide = {
      getWorkspaceDirs: async () => ["file:///ws"],
      listDir: async (dir: string) => {
        if (dir === "file:///ws/broken") {
          throw new Error("Operation not supported for object ENHC/XF");
        }
        return tree[dir] ?? [];
      },
      readFile: async () => "",
    } as any;

    const files = await walkDirs(ide);

    expect(files.sort()).toEqual(["file:///ws/ok/a.ts", "file:///ws/rules.md"]);
  });
});
