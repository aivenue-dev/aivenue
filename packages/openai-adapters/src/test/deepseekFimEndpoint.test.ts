import { describe, expect, it } from "vitest";
import { getDeepSeekFimEndpoint } from "../apis/DeepSeek.js";

describe("getDeepSeekFimEndpoint", () => {
  it.each([
    "https://api.deepseek.com/",
    "https://api.deepseek.com",
    "https://api.deepseek.com/beta",
    "https://api.deepseek.com/beta/",
    "https://api.deepseek.com/v1/",
  ])("%s", (apiBase) => {
    expect(getDeepSeekFimEndpoint(apiBase).toString()).toBe(
      "https://api.deepseek.com/beta/completions",
    );
  });

  it("keeps a proxy path", () => {
    expect(
      getDeepSeekFimEndpoint("https://proxy.example.com/deepseek/").toString(),
    ).toBe("https://proxy.example.com/deepseek/beta/completions");
  });
});
