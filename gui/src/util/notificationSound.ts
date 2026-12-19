let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") {
    return null;
  }
  const AudioContextClass =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioContextClass) {
    return null;
  }
  if (!audioContext) {
    audioContext = new AudioContextClass();
  }
  return audioContext;
}

/**
 * Play a short two-tone chime when a tool call needs user approval.
 * Does nothing when audio is not available.
 */
export function playApprovalSound(enabled: boolean = true) {
  if (!enabled) {
    return;
  }
  try {
    const context = getAudioContext();
    if (!context) {
      return;
    }
    if (context.state === "suspended") {
      void context.resume();
    }

    const now = context.currentTime;
    const notes = [
      { frequency: 880, start: 0, duration: 0.12 },
      { frequency: 660, start: 0.14, duration: 0.16 },
    ];

    for (const note of notes) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = note.frequency;
      gain.gain.setValueAtTime(0.0001, now + note.start);
      gain.gain.exponentialRampToValueAtTime(0.15, now + note.start + 0.01);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + note.start + note.duration,
      );
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now + note.start);
      oscillator.stop(now + note.start + note.duration + 0.02);
    }
  } catch {
    // Sound is optional; ignore playback failures
  }
}
