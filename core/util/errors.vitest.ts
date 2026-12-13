import { describe, expect, it } from "vitest";

import { describeError } from "./errors";

describe("describeError", () => {
  it("returns the message of a plain error", () => {
    expect(describeError(new Error("Bad request"))).toBe("Bad request");
  });

  it("includes the cause chain and a hint for network error codes", () => {
    const refused = Object.assign(
      new Error("connect ECONNREFUSED 127.0.0.1:11434"),
      { code: "ECONNREFUSED" },
    );
    const fetchFailed = new TypeError("fetch failed", { cause: refused });
    const error = new Error("Connection error.", { cause: fetchFailed });

    expect(describeError(error)).toBe(
      "Connection error.\nCaused by: fetch failed\nCaused by: connect ECONNREFUSED 127.0.0.1:11434\n\nNothing is accepting connections at that address. Check that the server is running and that apiBase is correct.",
    );
  });

  it("skips causes whose message is already included", () => {
    const cause = new Error("timeout");
    expect(describeError(new Error("Request failed: timeout", { cause }))).toBe(
      "Request failed: timeout",
    );
  });

  it("handles non-error values", () => {
    expect(describeError("plain text")).toBe("plain text");
    expect(describeError(undefined)).toBe("undefined");
  });
});
