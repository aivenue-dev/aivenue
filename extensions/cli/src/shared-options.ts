import { Command } from "commander";

// Function to add common options to any command
export function addCommonOptions(command: Command): Command {
  return command
    .option(
      "--config <path>",
      "Path to a config.yaml (defaults to ~/.aivenue/config.yaml)",
    )
    .option("--readonly", "Start in plan mode (read-only tools)")
    .option("--auto", "Start in auto mode (all tools allowed)")
    .option("--verbose", "Enable verbose logging")
    .option(
      "--rule <rule>",
      "Add a rule (a file path or string content). Can be specified multiple times.",
      (value: string, previous: string[] | undefined) => {
        const array = Array.isArray(previous) ? previous : [];
        array.push(value);
        return array;
      },
      [] as string[],
    )
    .option(
      "--mcp <path>",
      "Add an MCP server from a local YAML block file. Can be specified multiple times.",
      (value: string, previous: string[] | undefined) => {
        const array = Array.isArray(previous) ? previous : [];
        array.push(value);
        return array;
      },
      [] as string[],
    )
    .option(
      "--model <path>",
      "Add a model from a local YAML block file. Can be specified multiple times.",
      (value: string, previous: string[] | undefined) => {
        const array = Array.isArray(previous) ? previous : [];
        array.push(value);
        return array;
      },
      [] as string[],
    )
    .option(
      "--prompt <prompt>",
      "Add to the initial user message (a file path or string content). Can be specified multiple times.",
      (value: string, previous: string[] | undefined) => {
        const array = Array.isArray(previous) ? previous : [];
        array.push(value);
        return array;
      },
      [] as string[],
    )
    .option(
      "--allow <tool>",
      "Allow specified tool (overrides default policies). Can be specified multiple times.",
      (value: string, previous: string[] | undefined) => {
        const array = Array.isArray(previous) ? previous : [];
        array.push(value);
        return array;
      },
      [] as string[],
    )
    .option(
      "--ask <tool>",
      "Ask for permission before using specified tool (overrides default policies). Can be specified multiple times.",
      (value: string, previous: string[] | undefined) => {
        const array = Array.isArray(previous) ? previous : [];
        array.push(value);
        return array;
      },
      [] as string[],
    )
    .option(
      "--exclude <tool>",
      "Exclude specified tool from use (overrides default policies). Can be specified multiple times.",
      (value: string, previous: string[] | undefined) => {
        const array = Array.isArray(previous) ? previous : [];
        array.push(value);
        return array;
      },
      [] as string[],
    )
    .option(
      "--agent <path>",
      "Load a local agent file",
    );
}

// Function to merge parent options into subcommand options
export function mergeParentOptions(parentCommand: Command, options: any): any {
  const parentOpts = parentCommand.opts();
  const mergedOptions = { ...options };

  // List of options to inherit from parent if not present in subcommand
  const inheritableOptions = [
    "config",
    "readonly",
    "auto",
    "tools",
    "verbose",
    "rule",
    "mcp",
    "model",
    "prompt",
    "allow",
    "ask",
    "exclude",
    "agent",
  ];

  for (const optName of inheritableOptions) {
    if (
      parentOpts[optName] !== undefined &&
      mergedOptions[optName] === undefined
    ) {
      mergedOptions[optName] = parentOpts[optName];
    }
  }

  return mergedOptions;
}
