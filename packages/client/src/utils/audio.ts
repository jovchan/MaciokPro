/**
 * Web Audio API Sound Synthesizer for MaciokPro
 * Zero external audio assets or network downloads required.
 */

let audioCtx: AudioContext | null = null;
let muted = false;

// Initialize mute state from localStorage if available
if (typeof window !== 'undefined' && window.localStorage) {
  try {
    muted = localStorage.getItem('mahcok_audio_muted') === 'true';
  } catch {
    muted = false;
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  try {
    if (!audioCtx) {
      const AudioCtxClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtxClass) {
        audioCtx = new AudioCtxClass();
      }
    }

    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    return audioCtx;
  } catch {
    return null;
  }
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(val: boolean): void {
  muted = val;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      localStorage.setItem('mahcok_audio_muted', val ? 'true' : 'false');
    } catch {
      // Ignore storage errors
    }
  }
}

export function toggleMute(): boolean {
  const newVal = !muted;
  setMuted(newVal);
  return newVal;
}

/**
 * Sharp click sound when tile is tapped/selected
 */
export function playTileClick(): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1200, now);
    osc.frequency.exponentialRampToValueAtTime(400, now + 0.04);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.04);
  } catch {
    // Graceful fallback
  }
}

/**
 * Wood/bone tile clack when tile is discarded onto table
 */
export function playTileDiscard(): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    // First resonant body sound
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(450, now);
    osc1.frequency.exponentialRampToValueAtTime(120, now + 0.08);

    gain1.gain.setValueAtTime(0.3, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);

    osc1.start(now);
    osc1.stop(now + 0.08);

    // Second higher impact knock
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(900, now);
    osc2.frequency.exponentialRampToValueAtTime(250, now + 0.05);

    gain2.gain.setValueAtTime(0.2, now);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc2.connect(gain2);
    gain2.connect(ctx.destination);

    osc2.start(now);
    osc2.stop(now + 0.05);
  } catch {
    // Graceful fallback
  }
}

/**
 * Rattle sound for dice rolls
 */
export function playDiceRoll(): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const rattleTimes = [0, 0.05, 0.11, 0.17, 0.22];
    const freqs = [850, 600, 780, 520, 680];

    rattleTimes.forEach((delay, idx) => {
      const hitTime = now + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(freqs[idx % freqs.length], hitTime);
      osc.frequency.exponentialRampToValueAtTime(200, hitTime + 0.03);

      gain.gain.setValueAtTime(0.12, hitTime);
      gain.gain.exponentialRampToValueAtTime(0.001, hitTime + 0.03);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(hitTime);
      osc.stop(hitTime + 0.03);
    });
  } catch {
    // Graceful fallback
  }
}

/**
 * Triumphant rising chime / chord on winning (Hu)
 */
export function playHuVictory(): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    // C5, E5, G5, C6 triumphant major arpeggio
    const notes = [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, idx) => {
      const noteTime = now + idx * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, noteTime);

      gain.gain.setValueAtTime(0, noteTime);
      gain.gain.linearRampToValueAtTime(0.25, noteTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.5);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(noteTime);
      osc.stop(noteTime + 0.5);
    });
  } catch {
    // Graceful fallback
  }
}

/**
 * Alert chime when claim (Pong, Chow, Kong, Hu) is available
 */
export function playClaimChime(): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    // Dual pleasant chime: E5 -> B5
    const chimes = [
      { time: 0, freq: 659.25 },
      { time: 0.08, freq: 987.77 },
    ];

    chimes.forEach(({ time, freq }) => {
      const noteTime = now + time;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, noteTime);

      gain.gain.setValueAtTime(0, noteTime);
      gain.gain.linearRampToValueAtTime(0.2, noteTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(noteTime);
      osc.stop(noteTime + 0.35);
    });
  } catch {
    // Graceful fallback
  }
}
