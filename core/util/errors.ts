/**
 * Recursively retrieves the root cause of an error by traversing through its `cause` property.
 *
 * @param err - The error object to analyze. It can be of any type.
 * @returns The root cause of the error, or the original error if no further cause is found.
 */
export function getRootCause(err: any): any {
  if (err.cause) {
    return getRootCause(err.cause);
  }
  return err;
}

const ERROR_CODE_HINTS: Record<string, string> = {
  ECONNREFUSED:
    "Nothing is accepting connections at that address. Check that the server is running and that apiBase is correct.",
  ENOTFOUND:
    "The host name couldn't be resolved. Check apiBase, your network connection and any proxy settings.",
  EAI_AGAIN:
    "The host name couldn't be resolved. Check your network connection and any proxy settings.",
  ETIMEDOUT:
    "The connection timed out. Check your network and proxy settings, or raise requestOptions.timeout.",
  UND_ERR_CONNECT_TIMEOUT:
    "The connection timed out. Check your network and proxy settings, or raise requestOptions.timeout.",
  UND_ERR_HEADERS_TIMEOUT:
    "The server didn't respond in time. Raise requestOptions.timeout if the model is slow to start.",
  ECONNRESET:
    "The connection was closed by the server or a proxy before the response finished.",
  SELF_SIGNED_CERT_IN_CHAIN:
    "The server's certificate isn't trusted. Point requestOptions.caBundlePath at your CA certificate.",
  DEPTH_ZERO_SELF_SIGNED_CERT:
    "The server's certificate isn't trusted. Point requestOptions.caBundlePath at your CA certificate.",
  UNABLE_TO_VERIFY_LEAF_SIGNATURE:
    "The server's certificate isn't trusted. Point requestOptions.caBundlePath at your CA certificate.",
  UNABLE_TO_GET_ISSUER_CERT_LOCALLY:
    "The server's certificate isn't trusted. Point requestOptions.caBundlePath at your CA certificate.",
  CERT_HAS_EXPIRED: "The server's certificate has expired.",
};

/**
 * Describes an error for people, not just its top-level message: wrappers
 * such as "fetch failed" or "Connection error." hide the real reason in
 * `cause`, so each distinct message in the cause chain is included, followed
 * by a hint for common network error codes.
 */
export function describeError(err: unknown): string {
  const messages: string[] = [];
  let code: string | undefined;
  let current: any = err;
  for (let depth = 0; current && depth < 6; depth++) {
    const message =
      typeof current === "object" ? current.message : String(current);
    if (
      typeof message === "string" &&
      message.trim() &&
      !messages.some((seen) => seen.includes(message.trim()))
    ) {
      messages.push(message.trim());
    }
    if (
      !code &&
      typeof current === "object" &&
      typeof current.code === "string"
    ) {
      code = current.code;
    }
    current = typeof current === "object" ? current.cause : undefined;
  }

  let description =
    messages.length > 0 ? messages.join("\nCaused by: ") : String(err);
  const hint = code ? ERROR_CODE_HINTS[code] : undefined;
  if (hint) {
    description += `\n\n${hint}`;
  }
  return description;
}

export class AivenueError extends Error {
  reason: AivenueErrorReason;

  constructor(reason: AivenueErrorReason, message?: string) {
    super(message);
    this.reason = reason;
    this.name = "AivenueError";
  }
}

export enum AivenueErrorReason {
  // Find and Replace validation errors
  FindAndReplaceIdenticalOldAndNewStrings = "find_and_replace_identical_old_and_new_strings",
  FindAndReplaceMissingOldString = "find_and_replace_missing_old_string",
  FindAndReplaceNonFirstEmptyOldString = "find_and_replace_non_first_empty_old_string",
  FindAndReplaceMissingNewString = "find_and_replace_missing_new_string",
  FindAndReplaceInvalidReplaceAll = "find_and_replace_invalid_replace_all",
  FindAndReplaceOldStringNotFound = "find_and_replace_old_string_not_found",
  FindAndReplaceMultipleOccurrences = "find_and_replace_multiple_occurrences",
  FindAndReplaceMissingFilepath = "find_and_replace_missing_filepath",

  // Multi-edit
  MultiEditEditsArrayRequired = "multi_edit_edits_array_required",
  MultiEditEditsArrayEmpty = "multi_edit_edits_array_empty",
  MultiEditSubsequentEditsOnCreation = "multi_edit_subsequent_edits_on_creation",
  MultiEditEmptyOldStringNotFirst = "multi_edit_empty_old_string_not_first",

  // General Edit
  EditToolFileNotRead = "edit_tool_file_not_yet_read",

  // General File
  FileAlreadyExists = "file_already_exists",
  FileNotFound = "file_not_found",
  FileWriteError = "file_write_error",
  FileIsSecurityConcern = "file_is_security_concern",
  ParentDirectoryNotFound = "parent_directory_not_found",
  FileTooLarge = "file_too_large",
  PathResolutionFailed = "path_resolution_failed",
  InvalidLineNumber = "invalid_line_number",
  DirectoryNotFound = "directory_not_found",

  // Terminal/Command execution
  CommandExecutionFailed = "command_execution_failed",
  CommandNotAvailableInRemote = "command_not_available_in_remote",

  // Search
  SearchExecutionFailed = "search_execution_failed",

  // Rules
  RuleNotFound = "rule_not_found",

  // Skills
  SkillNotFound = "skill_not_found",

  // Other
  Unspecified = "unspecified", // I.e. a known error but no specific code for it
  Unknown = "unknown", // I.e. an unexpected error
}
