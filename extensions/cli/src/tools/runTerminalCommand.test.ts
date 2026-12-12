import fs from "fs";
import os from "os";
import path from "path";

import {
  appendOutputTail,
  isRunningInWsl,
  runTerminalCommandTool,
} from "./runTerminalCommand.js";

function nodeScript(source: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bash-tool-"));
  const file = path.join(dir, "script.cjs");
  fs.writeFileSync(file, source);
  const quote = process.platform === "win32" ? "'" : '"';
  // PowerShell needs & to run a quoted executable path
  const run = process.platform === "win32" ? "& " : "";
  return `${run}${quote}${process.execPath}${quote} ${quote}${file}${quote}`;
}

describe("runTerminalCommandTool", () => {
  const isWindows = process.platform === "win32";
  const isMac = process.platform === "darwin";
  const isLinux = process.platform === "linux";

  describe("basic platform-specific terminal execution", () => {
    it("should execute a simple echo command", async () => {
      let command: string;
      let expectedOutput: string;

      if (isWindows) {
        command = 'Write-Output "hello world"';
        expectedOutput = "hello world";
      } else {
        command = 'echo "hello world"';
        expectedOutput = "hello world";
      }

      const result = await runTerminalCommandTool.run({ command });
      expect(result.trim()).toBe(expectedOutput);
    });

    it("should get current directory", async () => {
      let command: string;

      if (isWindows) {
        command = "Get-Location | Select-Object -ExpandProperty Path";
      } else {
        command = "pwd";
      }

      const result = await runTerminalCommandTool.run({ command });

      if (isWindows) {
        // Windows paths like C:\path\to\dir
        expect(result.trim()).toMatch(/^[A-Za-z]:\\.*/);
      } else {
        // Unix paths like /path/to/dir
        expect(result.trim()).toMatch(/^\/.*$/);
      }
    });

    it("should list directory contents", async () => {
      let command: string;

      if (isWindows) {
        command = "Get-ChildItem | Select-Object -ExpandProperty Name";
      } else {
        command = "ls";
      }

      const result = await runTerminalCommandTool.run({ command });
      // Should return some directory content (not empty)
      expect(result.length).toBeGreaterThan(0);
    });

    it("should handle command that produces version info", async () => {
      // Node.js should be available on all platforms in CI
      const command = "node --version";
      const result = await runTerminalCommandTool.run({ command });

      // Should contain version number (starts with v)
      expect(result.trim()).toMatch(/^v\d+\.\d+\.\d+/);
    });
  });

  describe("basic error handling", () => {
    it("should handle non-existent commands", async () => {
      // Path-qualified, so PowerShell doesn't search every module on
      // PSModulePath for the name first, which can be slow on CI runners
      // with many modules installed. The 20s tool timeout fires before
      // vitest's, so a stall fails with the command's output.
      const command =
        process.platform === "win32"
          ? ".\\definitely-not-a-real-command-xyz123"
          : "./definitely-not-a-real-command-xyz123";

      await expect(
        runTerminalCommandTool.run({ command, timeout: 20 }),
      ).rejects.toMatch(
        /Error \(exit code|not found|not recognized|No such file/,
      );
    });
  });

  describe("output and process lifetime", () => {
    it("returns when the command exits but leaves a background process holding its output", async () => {
      const command = nodeScript(`
        const { spawn } = require("child_process");
        spawn(process.execPath, ["-e", "setTimeout(() => {}, 20000)"], {
          stdio: "inherit",
          detached: true,
        }).unref();
        console.log("started");
      `);

      const startedAt = Date.now();
      const result = await runTerminalCommandTool.run({ command });

      expect(result).toContain("started");
      expect(Date.now() - startedAt).toBeLessThan(10000);
    }, 30000);

    it("truncates the error result of a failing command", async () => {
      const command = nodeScript(`
        process.stderr.write("x".repeat(400000) + "\\nlast line\\n");
        process.exitCode = 1;
      `);

      const error = await runTerminalCommandTool.run({ command }).then(
        () => "",
        (e: string) => e,
      );

      expect(error).toContain("last line");
      expect(error.length).toBeLessThan(60000);
    }, 30000);

    it("keeps only the end of the output in memory", () => {
      expect(appendOutputTail("abc", "def", 4)).toBe("cdef");
      expect(appendOutputTail("ab", "c", 4)).toBe("abc");
    });
  });

  describe("platform-specific features", () => {
    if (isWindows) {
      it("should work with Windows commands", async () => {
        const result = await runTerminalCommandTool.run({
          command: "Write-Output $env:OS",
        });
        expect(result.trim()).toBe("Windows_NT");
      });
    }

    if (isMac) {
      it("should work with macOS commands", async () => {
        const result = await runTerminalCommandTool.run({
          command: "uname -s",
        });
        expect(result.trim()).toBe("Darwin");
      });
    }

    if (isLinux) {
      it("should work with Linux commands", async () => {
        const result = await runTerminalCommandTool.run({
          command: "uname -s",
        });
        expect(result.trim()).toBe("Linux");
      });
    }
  });

  describe("WSL detection", () => {
    it("should cache the WSL detection result", () => {
      const firstResult = isRunningInWsl();
      const secondResult = isRunningInWsl();
      expect(firstResult).toBe(secondResult);
    });

    if (!isLinux) {
      it("should return false on non-Linux platforms", () => {
        expect(isRunningInWsl()).toBe(false);
      });
    }
  });
});
