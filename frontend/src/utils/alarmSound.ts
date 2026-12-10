// Web Audio API industrial alarm synthesizer for anomaly alerts

let audioCtx: AudioContext | null = null;
let activeOscillators: OscillatorNode[] = [];
let activeTimeout: ReturnType<typeof setTimeout> | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function stopAnomalyAlarm(): void {
  if (activeTimeout) {
    clearTimeout(activeTimeout);
    activeTimeout = null;
  }
  activeOscillators.forEach((osc) => {
    try {
      osc.stop();
      osc.disconnect();
    } catch {
      // Ignore already stopped oscillators
    }
  });
  activeOscillators = [];
}

/**
 * Plays a 3-pulse two-tone industrial alarm sound when an anomaly is detected.
 */
export function playAnomalyAlarm(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  stopAnomalyAlarm();

  const now = ctx.currentTime;
  const pulseCount = 3;
  const pulseDuration = 0.28;
  const gapDuration = 0.12;

  for (let i = 0; i < pulseCount; i++) {
    const start = now + i * (pulseDuration + gapDuration);
    const mid = start + pulseDuration * 0.5;
    const end = start + pulseDuration;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(880, start);
    osc.frequency.setValueAtTime(660, mid);

    // Smooth envelope to avoid clicks
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
    gain.gain.setValueAtTime(0.18, end - 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, end);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(end);
    activeOscillators.push(osc);
  }

  activeTimeout = setTimeout(() => {
    activeOscillators = [];
    activeTimeout = null;
  }, pulseCount * (pulseDuration + gapDuration) * 1000 + 100);
}
