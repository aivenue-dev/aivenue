import { describe, expect, it, vi } from "vitest";
import { countTokensAsync } from "../../llm/countTokens";

// The real async tokenizer runs in a worker that isn't built for tests
vi.mock("../../llm/countTokens", () => ({
  countTokensAsync: async (text: string) => Math.ceil(text.length / 4),
}));
import {
  fitFileToHalfOfContext,
  throwIfFileExceedsHalfOfContext,
} from "./readFileLimit";

const model = { title: "gpt-4o", contextLength: 2000 } as any;
const bigFile = Array.from(
  { length: 400 },
  (_, i) => `const value${i} = "line number ${i}";`,
).join("\n");

describe("fitFileToHalfOfContext", () => {
  it("returns a small file unchanged", async () => {
    expect(await fitFileToHalfOfContext("a.ts", "hello", model)).toBe("hello");
  });

  it("returns the lines that fit and says how to read the rest", async () => {
    const result = await fitFileToHalfOfContext("a.ts", bigFile, model);
    const match = /showing lines 1-(\d+) of 400/.exec(result);
    expect(match).not.toBeNull();
    const shown = Number(match![1]);
    expect(shown).toBeGreaterThan(10);
    expect(
      result.startsWith(bigFile.split("\n").slice(0, shown).join("\n")),
    ).toBe(true);
    expect(result).toContain(`read_file_range to read lines ${shown + 1}`);
    expect(result).toContain("contextLength 2000");
    expect(await countTokensAsync(result, model.title)).toBeLessThanOrEqual(
      1000,
    );
  });

  it("the range tool still refuses an oversized range, with the reason", async () => {
    await expect(
      throwIfFileExceedsHalfOfContext("a.ts", bigFile, model),
    ).rejects.toThrow(/set contextLength/);
  });
});
