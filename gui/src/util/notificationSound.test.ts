import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const createOscillator = vi.fn(() => ({
  type: "sine",
  frequency: { value: 0 },
  connect: vi.fn(),
  start: vi.fn(),
  stop: vi.fn(),
}));
const createGain = vi.fn(() => ({
  gain: {
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  },
  connect: vi.fn(),
}));

class MockAudioContext {
  state = "running";
  currentTime = 0;
  destination = {};
  resume = vi.fn();
  createOscillator = createOscillator;
  createGain = createGain;
}

describe("playApprovalSound", () => {
  beforeEach(() => {
    vi.resetModules();
    createOscillator.mockClear();
    createGain.mockClear();
    vi.stubGlobal("AudioContext", MockAudioContext);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("plays the sound by default", async () => {
    const { playApprovalSound } = await import("./notificationSound");

    playApprovalSound();

    expect(createOscillator).toHaveBeenCalledTimes(2);
  });

  test("does not play when disabled", async () => {
    const { playApprovalSound } = await import("./notificationSound");

    playApprovalSound(false);

    expect(createOscillator).not.toHaveBeenCalled();
  });

  test("plays when explicitly enabled", async () => {
    const { playApprovalSound } = await import("./notificationSound");

    playApprovalSound(true);

    expect(createOscillator).toHaveBeenCalledTimes(2);
  });
});
