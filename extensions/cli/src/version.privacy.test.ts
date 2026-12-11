import { afterEach, describe, expect, it, vi } from "vitest";

describe("version check (#13529)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("makes no request when the module is imported", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await import("./version.js");

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not send a machine identifier when checking", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ version: "9.9.9" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const { getLatestVersion } = await import("./version.js");
    await expect(getLatestVersion()).resolves.toBe("9.9.9");

    const url = String(fetchMock.mock.calls[0][0]);
    expect(new URL(url).search).toBe("");
  });
});
