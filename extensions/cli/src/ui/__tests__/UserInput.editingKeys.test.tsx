import { render } from "ink-testing-library";
import React from "react";
import { describe, expect, it, vi } from "vitest";

import { UserInput } from "../UserInput.js";

const LEFT = "\x1b[D";
const tick = () => new Promise((resolve) => setTimeout(resolve, 20));

async function typeKeys(keys: string[]) {
  const onSubmit = vi.fn();
  const { stdin, unmount } = render(
    <UserInput
      onSubmit={onSubmit}
      inputMode={true}
      disabled={false}
      isWaitingForResponse={false}
    />,
  );
  await tick();
  for (const key of keys) {
    stdin.write(key);
    await tick();
  }
  stdin.write("\r");
  await tick();
  unmount();
  return onSubmit.mock.calls[0]?.[0];
}

// upstream Continue issue 13265: Delete acted like Backspace and End did
// nothing in the CLI prompt.
describe("UserInput editing keys", () => {
  it("Delete removes the character after the cursor", async () => {
    expect(await typeKeys(["abcd", LEFT, LEFT, "\x1b[3~"])).toBe("abd");
  });

  it("Backspace still removes the character before the cursor", async () => {
    expect(await typeKeys(["abcd", LEFT, LEFT, "\x7f"])).toBe("acd");
  });

  it("End moves to the end of the line and Home to its start", async () => {
    expect(
      await typeKeys(["abcd", LEFT, LEFT, "\x1b[F", "x", "\x1b[H", "y"]),
    ).toBe("yabcdx");
  });
});
