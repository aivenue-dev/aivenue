import { myersDiff } from "../diff/myers";
import { LineStream } from "../diff/util";

const FENCE_LINE = /^\s*(`{3,}|~{3,})/;

// "// ... existing code ...", "# ... rest of file ...", "<!-- ... unchanged ... -->", ...
const PLACEHOLDER_LINE =
  /^\s*(\/\/|#|--|;|%|<!--|\/\*|\{\/\*)\s*\.{3}\s*(existing|rest of|remaining|unchanged|previous|other)\b/i;

const MIN_LINES_FOR_TRUNCATION_CHECK = 10;

function countFences(lines: string[]): number {
  return lines.filter((line) => FENCE_LINE.test(line)).length;
}

/**
 * Extracts the file an apply model returned. The model wraps the whole file
 * in one code fence, so only that wrapper is removed: fences that belong to
 * the file, like a ```bash block in a Markdown file, are kept.
 */
export async function* extractAppliedFile(
  lines: LineStream,
  originalLines: string[],
): LineStream {
  const output: string[] = [];
  for await (const line of lines) {
    output.push(line);
  }

  while (output.length > 0 && output[0].trim() === "") {
    output.shift();
  }

  const originalStartsWithFence = FENCE_LINE.test(
    originalLines.find((line) => line.trim() !== "") ?? "",
  );
  if (
    output.length > 0 &&
    FENCE_LINE.test(output[0]) &&
    !originalStartsWithFence
  ) {
    output.shift();
  }

  // The file's own fences keep their parity, so an extra fence closes the
  // wrapper; whatever follows it is the model talking.
  if ((countFences(output) - countFences(originalLines)) % 2 !== 0) {
    let lastFence = output.length - 1;
    while (!FENCE_LINE.test(output[lastFence])) {
      lastFence--;
    }
    output.length = lastFence;
  }

  yield* output;
}

/**
 * Throws when an apply result would damage the file instead of editing it.
 */
export function validateAppliedFile({
  originalLines,
  newLines,
  newCode,
}: {
  originalLines: string[];
  newLines: string[];
  newCode: string;
}) {
  const original = new Set(originalLines.map((line) => line.trim()));
  const placeholder = newLines.find(
    (line) => PLACEHOLDER_LINE.test(line) && !original.has(line.trim()),
  );
  if (placeholder !== undefined) {
    throw new Error(
      `The apply model returned a placeholder ("${placeholder.trim()}") instead of the code it stands for, so the file was not changed. Retry, or make the change with single_find_and_replace.`,
    );
  }

  // A partial snippet that comes back as the whole new file deletes
  // everything it did not mention.
  const nonBlankOriginal = originalLines.filter((line) => line.trim() !== "");
  const snippetLines = newCode.split("\n").filter((line) => line.trim() !== "");
  if (
    nonBlankOriginal.length < MIN_LINES_FOR_TRUNCATION_CHECK ||
    snippetLines.length * 2 >= nonBlankOriginal.length
  ) {
    return;
  }
  const kept = myersDiff(originalLines.join("\n"), newLines.join("\n")).filter(
    (line) => line.type === "same" && line.line.trim() !== "",
  ).length;
  if (kept * 2 < nonBlankOriginal.length) {
    throw new Error(
      `Applying these changes would delete ${nonBlankOriginal.length - kept} of ${nonBlankOriginal.length} lines, so the file was not changed. Send the changed code with enough surrounding lines or "... existing code ..." placeholders to locate it, or use single_find_and_replace.`,
    );
  }
}
