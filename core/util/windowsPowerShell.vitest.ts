import { describe, expect, it } from "vitest";

import { findWindowsPowerShell } from "./windowsPowerShell";

describe("findWindowsPowerShell", () => {
  it("prefers pwsh.exe when it is on PATH", () => {
    const pathValue =
      'C:\\Windows\\System32;"C:\\Program Files\\PowerShell\\7"';
    const shell = findWindowsPowerShell(
      pathValue,
      (file) => file === "C:\\Program Files\\PowerShell\\7\\pwsh.exe",
    );
    expect(shell).toBe("C:\\Program Files\\PowerShell\\7\\pwsh.exe");
  });

  it("falls back to Windows PowerShell without pwsh", () => {
    expect(findWindowsPowerShell("C:\\Windows\\System32", () => false)).toBe(
      "powershell.exe",
    );
    expect(findWindowsPowerShell(undefined, () => true)).toBe("powershell.exe");
  });
});
