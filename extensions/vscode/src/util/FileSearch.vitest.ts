import { beforeEach, describe, expect, it, vi } from "vitest";

const walkState = vi.hoisted(() => ({ total: 0, walked: 0 }));

vi.mock("vscode", () => ({
  workspace: {
    asRelativePath: (uri: string) => uri.replace("file:///ws/", ""),
  },
}));

vi.mock("core/indexing/walkDir", () => ({
  walkDirAsync: async function* () {
    const total = walkState.total;
    for (let i = 0; i < total; i++) {
      walkState.walked++;
      yield `file:///ws/src/file${i}.ts`;
    }
  },
}));

import { FileSearch, MAX_INDEXED_FILES } from "./FileSearch";

async function waitForIndexing() {
  for (let i = 0; i < 1000; i++) {
    await new Promise((resolve) => setImmediate(resolve));
  }
}

// upstream Continue issue 13249: indexing a huge workspace in one
// synchronous call froze the extension host and crashed Remote-SSH windows.
describe("FileSearch", () => {
  const ide = { getWorkspaceDirs: async () => ["file:///ws"] } as any;

  beforeEach(() => {
    walkState.walked = 0;
  });

  it("indexes workspace files for search", async () => {
    walkState.total = 1200;
    const search = new FileSearch(ide);
    await waitForIndexing();
    expect(search.search("file1199")[0]?.id).toBe("file:///ws/src/file1199.ts");
  });

  it("yields to the event loop while indexing", async () => {
    walkState.total = 5000;
    new FileSearch(ide);
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));
    expect(walkState.walked).toBeLessThan(5000);
    await waitForIndexing();
  });

  it("stops walking at the file limit", async () => {
    walkState.total = MAX_INDEXED_FILES + 5000;
    new FileSearch(ide);
    await waitForIndexing();
    expect(walkState.walked).toBe(MAX_INDEXED_FILES);
  });
});
