/**
 * Request rules that depend on which Claude model is called.
 *
 * Claude Opus 4.7 and every later model (Opus 4.8, Opus 5, Opus 5.5,
 * Sonnet 5, Sonnet 5.5, Haiku 5.5, Fable, Mythos) reject sampling parameters
 * (temperature, top_p, top_k) and `budget_tokens` thinking with a 400. They
 * use adaptive thinking instead. Some of them also refuse to turn thinking
 * off, or refuse a forced tool choice.
 */

export type AnthropicThinking =
  | { type: "enabled"; budget_tokens: number }
  | { type: "adaptive" }
  | { type: "disabled" }
  | { type: "between_tools" };

interface ClaudeVersion {
  family: "opus" | "sonnet" | "haiku" | "fable" | "mythos";
  major: number;
  minor: number;
}

export function parseClaudeVersion(
  model: string | undefined,
): ClaudeVersion | undefined {
  if (!model) {
    return undefined;
  }
  const match =
    /claude-(opus|sonnet|haiku|fable|mythos)-(\d+)(?:[.-](\d)(?!\d))?/i.exec(
      model,
    );
  if (!match) {
    return undefined;
  }
  return {
    family: match[1].toLowerCase() as ClaudeVersion["family"],
    major: Number(match[2]),
    minor: match[3] ? Number(match[3]) : 0,
  };
}

function isAtLeast(version: ClaudeVersion, major: number, minor: number) {
  return (
    version.major > major || (version.major === major && version.minor >= minor)
  );
}

/** True for models that only take adaptive thinking and no sampling params. */
export function usesAdaptiveThinking(model: string | undefined): boolean {
  const version = parseClaudeVersion(model);
  if (!version) {
    return false;
  }
  if (version.family === "fable" || version.family === "mythos") {
    return true;
  }
  return isAtLeast(version, 4, 7);
}

/** Thinking can't be turned off on these: omit the parameter instead. */
function thinkingAlwaysOn(version: ClaudeVersion): boolean {
  return (
    version.family === "fable" ||
    version.family === "mythos" ||
    (version.family === "opus" && isAtLeast(version, 5, 5))
  );
}

/**
 * Whether a forced tool choice (`any` / `tool`) is rejected. Opus 5.5,
 * Sonnet 5.5 and Fable / Mythos 5.1 and later only take `auto`.
 */
export function rejectsForcedToolChoice(model: string | undefined): boolean {
  const version = parseClaudeVersion(model);
  if (!version) {
    return false;
  }
  switch (version.family) {
    case "fable":
    case "mythos":
      return isAtLeast(version, 5, 1);
    case "opus":
    case "sonnet":
      return isAtLeast(version, 5, 5);
    default:
      return false;
  }
}

/**
 * The `thinking` parameter for a request, or undefined to leave it out.
 * `reasoning` is the user's setting: true, false or not set.
 */
export function getAnthropicThinking(
  model: string | undefined,
  reasoning: boolean | undefined,
  budgetTokens: number,
): AnthropicThinking | undefined {
  if (!usesAdaptiveThinking(model)) {
    return reasoning
      ? { type: "enabled", budget_tokens: budgetTokens }
      : undefined;
  }
  if (reasoning === true) {
    return { type: "adaptive" };
  }
  if (reasoning !== false) {
    return undefined;
  }
  const version = parseClaudeVersion(model)!;
  if (thinkingAlwaysOn(version)) {
    return undefined;
  }
  // Sonnet 5.5 rejects "disabled"; "between_tools" is its way to turn
  // thinking off.
  if (version.family === "sonnet" && isAtLeast(version, 5, 5)) {
    return { type: "between_tools" };
  }
  return { type: "disabled" };
}
