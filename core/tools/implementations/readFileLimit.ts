import { ILLM } from "../..";
import { BuiltInToolNames } from "../builtIn";
import { countTokensAsync } from "../../llm/countTokens";
import { AivenueError, AivenueErrorReason } from "../../util/errors";

function limitExplanation(model: ILLM) {
  return (
    `Files may use half of the model's context window (contextLength ${model.contextLength}). ` +
    `If the model supports a larger context, set contextLength for it in config.`
  );
}

export async function throwIfFileExceedsHalfOfContext(
  filepath: string,
  content: string,
  model: ILLM | null,
) {
  if (model) {
    const tokens = await countTokensAsync(content, model.title);
    const tokenLimit = model.contextLength / 2;
    if (tokens > tokenLimit) {
      throw new AivenueError(
        AivenueErrorReason.FileTooLarge,
        `File ${filepath} is too large (${tokens} tokens vs ${tokenLimit} token limit). ` +
          `${limitExplanation(model)} Read a smaller range of lines instead.`,
      );
    }
  }
}

/**
 * Returns the file content, or as many whole lines from its start as fit in
 * half of the model's context, with a note saying how to read the rest.
 */
export async function fitFileToHalfOfContext(
  filepath: string,
  content: string,
  model: ILLM | null,
): Promise<string> {
  if (!model) {
    return content;
  }
  const tokenLimit = model.contextLength / 2;
  const tokens = await countTokensAsync(content, model.title);
  if (tokens <= tokenLimit) {
    return content;
  }

  const lines = content.split("\n");
  // Leave room for the note
  const budget = tokenLimit - 200;
  let fits = 0;
  let low = 1;
  let high = lines.length - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const count = await countTokensAsync(
      lines.slice(0, mid).join("\n"),
      model.title,
    );
    if (count <= budget) {
      fits = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  if (fits === 0) {
    throw new AivenueError(
      AivenueErrorReason.FileTooLarge,
      `File ${filepath} is too large (${tokens} tokens vs ${tokenLimit} token limit), and its first line alone doesn't fit. ` +
        limitExplanation(model),
    );
  }

  return (
    lines.slice(0, fits).join("\n") +
    `\n\n[Truncated: showing lines 1-${fits} of ${lines.length}. The whole file is ${tokens} tokens. ` +
    `${limitExplanation(model)} Use ${BuiltInToolNames.ReadFileRange} to read lines ${fits + 1} onwards.]`
  );
}
