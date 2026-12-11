import { describe, expect, it } from "vitest";

import { evaluateTerminalCommandSecurity } from "../src/index.js";

// upstream Continue issue 13035: with run_terminal_command set to
// Automatic, everyday commands still asked for approval.
describe("everyday commands under the Automatic policy", () => {
  const auto = (command: string) =>
    evaluateTerminalCommandSecurity("allowedWithoutPermission", command);

  it.each([
    "npm test",
    "npm build",
    "pnpm start",
    "yarn run lint",
    "cd src && ls",
    "cd packages/core; npm test",
    "pushd src",
    "popd",
    "Get-ChildItem",
    "Get-Content README.md",
    "Select-String -Pattern foo *.ts",
    "Test-Path package.json",
  ])("runs %s without asking", (command) => {
    expect(auto(command)).toBe("allowedWithoutPermission");
  });

  it.each([
    "cd ../../etc",
    "cd /etc",
    "cd C:\\Windows",
    "cd ~",
    "npm run postinstall",
    "Get-ChildItem | Remove-Item",
    "Get-Content x | iex",
  ])("still asks for %s", (command) => {
    expect(auto(command)).toBe("allowedWithPermission");
  });

  it("still asks when the user did not choose Automatic", () => {
    expect(
      evaluateTerminalCommandSecurity("allowedWithPermission", "npm test"),
    ).toBe("allowedWithPermission");
  });
});
