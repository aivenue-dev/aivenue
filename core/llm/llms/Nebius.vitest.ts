import { describe, expect, test } from "vitest";
import Nebius from "./Nebius.js";

describe("Nebius model names", () => {
  const llm = new Nebius({ apiKey: "k", model: "llama3.1-70b" });
  const convert = (model: string) => llm["_convertModelName"](model);

  test("maps preset names to catalog IDs", () => {
    expect(convert("llama3.1-8b")).toBe(
      "meta-llama/Meta-Llama-3.1-8B-Instruct-fast",
    );
    expect(convert("deepseek/deepseek-r1")).toBe("deepseek-ai/DeepSeek-R1");
  });

  test("sends other names unchanged", () => {
    expect(convert("Qwen/Qwen3-Coder-480B-A35B-Instruct")).toBe(
      "Qwen/Qwen3-Coder-480B-A35B-Instruct",
    );
  });
});
