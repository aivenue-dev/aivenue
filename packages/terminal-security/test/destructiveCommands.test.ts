import { describe, expect, it } from "vitest";

import { evaluateTerminalCommandSecurity } from "../src/evaluateTerminalCommandSecurity.js";

// In headless/auto mode only a "disabled" verdict stops a command, so these
// must be disabled even when the user's policy is "allow" (#13001).
describe("destructive commands are disabled (#13001)", () => {
  it.each([
    "rm -rf $HOME",
    "rm -rf ${HOME}",
    "rm -rf $HOME/",
    "rm -rf /home",
    "rm -rf /home/alice",
    "rm -rf /Users/alice",
    "rm -rf /root",
    "rm -rf /var",
    "rm -rf /opt",
    "rm -rf /srv",
    "rm -rf /boot",
    "rm -rf ~/",
    "find / -delete",
    "find ~ -type f -delete",
    "find $HOME -name '*' -delete",
    "find /home -exec rm -rf {} +",
    "shred -u /dev/sda",
    "truncate -s 0 /dev/sda",
    "wipefs -a /dev/sda",
    "blkdiscard /dev/nvme0n1",
    "pkexec bash",
  ])("%s", (command) => {
    expect(
      evaluateTerminalCommandSecurity("allowedWithoutPermission", command),
    ).toBe("disabled");
  });
});

describe("ordinary cleanup is not disabled", () => {
  it.each([
    "rm -rf node_modules",
    "rm -rf ./build",
    "rm -rf /home/alice/project/dist",
    "rm -rf /tmp/aivenue-test",
    "find . -name '*.pyc' -delete",
    "shred -u secrets.txt",
    "truncate -s 0 app.log",
  ])("%s", (command) => {
    expect(
      evaluateTerminalCommandSecurity("allowedWithoutPermission", command),
    ).not.toBe("disabled");
  });
});
