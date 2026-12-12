import { describe, expect, it } from "vitest";

import { getVertexProjectApiBase } from "../apis/VertexAI.js";

// upstream Continue issue 13318: region "eu" produced the invalid host
// eu-aiplatform.googleapis.com.
describe("getVertexProjectApiBase", () => {
  it.each([
    [
      "eu",
      "https://aiplatform.eu.rep.googleapis.com/v1/projects/p/locations/eu/",
    ],
    [
      "us",
      "https://aiplatform.us.rep.googleapis.com/v1/projects/p/locations/us/",
    ],
    [
      "global",
      "https://aiplatform.googleapis.com/v1/projects/p/locations/global/",
    ],
    [
      "us-central1",
      "https://us-central1-aiplatform.googleapis.com/v1/projects/p/locations/us-central1/",
    ],
  ])("uses the right host for %s", (region, expected) => {
    expect(getVertexProjectApiBase(region, "p")).toBe(expected);
  });
});
