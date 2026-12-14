/**
 * Static list of built-in tool names.
 * Kept separate from allBuiltIns.ts to avoid circular dependency:
 * ToolPermissionService -> allBuiltIns -> runTerminalCommand -> services/index -> ToolPermissionService
 *
 * When adding a new built-in tool, update both this list and ALL_BUILT_IN_TOOLS in allBuiltIns.ts.
 */
export const BUILT_IN_TOOL_NAMES = [
  "AskQuestion",
  "Edit",
  "Exit",
  "Fetch",
  "List",
  "Memory",
  "MultiEdit",
  "Read",
  "ReportFailure",
  "Bash",
  "Search",
  "SearchPastChats",
  "Status",
  "Subagent",
  "Skills",
  "Diff",
  "Checklist",
  "WebSearch",
  "Write",
] as const;
