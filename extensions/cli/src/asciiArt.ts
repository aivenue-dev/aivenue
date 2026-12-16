import chalk from "chalk";
import gradient from "gradient-string";

import { getVersion } from "./version.js";

const d = chalk.dim;

// Ruby → Neon crimson → Electric rose, the brand palette.
const brand = gradient(["#a90e38", "#ff536f", "#ff7188"]);

export const AIVENUE_ASCII_ART = `
${brand.multiline(`  █████╗ ██╗██╗   ██╗███████╗███╗   ██╗██╗   ██╗███████╗
 ██╔══██╗██║██║   ██║██╔════╝████╗  ██║██║   ██║██╔════╝
 ███████║██║██║   ██║█████╗  ██╔██╗ ██║██║   ██║█████╗
 ██╔══██║██║╚██╗ ██╔╝██╔══╝  ██║╚██╗██║██║   ██║██╔══╝
 ██║  ██║██║ ╚████╔╝ ███████╗██║ ╚████║╚██████╔╝███████╗
 ╚═╝  ╚═╝╚═╝  ╚═══╝  ╚══════╝╚═╝  ╚═══╝ ╚═════╝ ╚══════╝`)}
                                                    ${d("v" + getVersion())}`;

// The Aivenue mark, for terminals too narrow for the name
const MARK_ASCII_ART = `
${brand.multiline(`     ████
    ██████
   ███  ███
  ███ ▄▄ ███
 ███ ████ ███`)}
  ${d("v" + getVersion())}`;

// Minimum terminal width required to display ASCII art properly
const MIN_WIDTH_FOR_ASCII_ART = 75;

/**
 * Returns the ASCII art only if the terminal is wide enough to display it properly.
 * If the terminal is too narrow, returns the mark and the version.
 */
export function getDisplayableAsciiArt(): string {
  const terminalWidth = process.stdout.columns || 80;

  if (terminalWidth >= MIN_WIDTH_FOR_ASCII_ART) {
    return AIVENUE_ASCII_ART;
  }

  return MARK_ASCII_ART;
}
