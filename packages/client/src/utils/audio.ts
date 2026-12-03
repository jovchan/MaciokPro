/**
 * Web Audio API Sound Synthesizer & Background Music Controller for MaciokPro
 */

export const DEFAULT_MUSIC_VOLUME = 0.3;
export const MUSIC_VOLUME_STORAGE_KEY = 'maciok_music_volume';
export const MUSIC_MUTED_STORAGE_KEY = 'maciok_music_muted';
export const BGM_SRC = '/chinese-song.mp3';

let audioCtx: AudioContext | null = null;
let bgmAudio: HTMLAudioElement | null = null;
let muted = false;
let musicVolume = DEFAULT_MUSIC_VOLUME;
let musicMuted = false;

function clampVolume(volume: number): number {
  const safe = Number.isFinite(volume) ? volume : DEFAULT_MUSIC_VOLUME;
  return Math.max(0, Math.min(1, safe));
}

function readStoredStates(): void {
  muted = false;
  musicVolume = DEFAULT_MUSIC_VOLUME;
  musicMuted = false;

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      muted = localStorage.getItem('mahcok_audio_muted') === 'true';
    } catch {
      muted = false;
    }

    try {
      const rawVol = localStorage.getItem(MUSIC_VOLUME_STORAGE_KEY);
      if (rawVol !== null) {
        const parsed = parseFloat(rawVol);
        musicVolume = Number.isFinite(parsed) ? clampVolume(parsed) : DEFAULT_MUSIC_VOLUME;
      }
    } catch {
      musicVolume = DEFAULT_MUSIC_VOLUME;
    }

    try {
      musicMuted = localStorage.getItem(MUSIC_MUTED_STORAGE_KEY) === 'true';
    } catch {
      musicMuted = false;
    }
  }
}

// Initialize states from localStorage if available
readStoredStates();

function isUnmockedJsdomMediaMethod(fn: unknown, protoFn: unknown): boolean {
  if (typeof fn !== 'function') return true;
  if (
    typeof navigator !== 'undefined' &&
    /jsdom/i.test(navigator.userAgent || '') &&
    fn === protoFn &&
    !(fn as { mock?: unknown }).mock
  ) {
    return true;
  }
  return false;
}

function safePlayMedia(audio: HTMLAudioElement): Promise<boolean> {
  try {
    const protoPlay =
      typeof HTMLMediaElement !== 'undefined' ? HTMLMediaElement.prototype.play : undefined;
    if (isUnmockedJsdomMediaMethod(audio.play, protoPlay)) {
      return Promise.resolve(false);
    }
    const result = audio.play();
    if (result && typeof (result as Promise<unknown>).then === 'function') {
      return (result as Promise<unknown>).then(
        () => true,
        () => false
      );
    }
    return Promise.resolve(true);
  } catch {
    // Graceful fallback when autoplay or media playback is blocked
    return Promise.resolve(false);
  }
}

function safePauseMedia(audio: HTMLAudioElement): void {
  try {
    const protoPause =
      typeof HTMLMediaElement !== 'undefined' ? HTMLMediaElement.prototype.pause : undefined;
    if (isUnmockedJsdomMediaMethod(audio.pause, protoPause)) {
      return;
    }
    audio.pause();
  } catch {
    // Graceful fallback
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

/**
 * Warm two-note bell/wood chime (D5 -> A5, ~0.18s) when it becomes the player's turn
 */
export function playYourTurn(): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const notes = [
      { delay: 0, freq: 587.33, type: 'triangle' as OscillatorType, duration: 0.11 },
      { delay: 0.07, freq: 880, type: 'sine' as OscillatorType, duration: 0.11 },
    ];

    notes.forEach(({ delay, freq, type, duration }) => {
      const noteTime = now + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, noteTime);

      gain.gain.setValueAtTime(0, noteTime);
      gain.gain.linearRampToValueAtTime(0.16, noteTime + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, noteTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(noteTime);
      osc.stop(noteTime + duration);
    });
  } catch {
    // Graceful fallback
  }
}

export function getMusicVolume(): number {
  return musicVolume;
}

export function setMusicVolume(volume: number): void {
  const clamped = clampVolume(volume);
  musicVolume = clamped;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      localStorage.setItem(MUSIC_VOLUME_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore storage errors
    }
  }

  if (bgmAudio) {
    bgmAudio.volume = musicVolume;
  }

  if (clamped > 0 && musicMuted) {
    setMusicMuted(false);
  } else if (clamped === 0 && bgmAudio) {
    safePauseMedia(bgmAudio);
  } else if (clamped > 0 && bgmAudio && bgmAudio.paused && !musicMuted) {
    void safePlayMedia(bgmAudio);
  }
}

export function isMusicMuted(): boolean {
  return musicMuted;
}

export function setMusicMuted(val: boolean): void {
  musicMuted = val;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      localStorage.setItem(MUSIC_MUTED_STORAGE_KEY, val ? 'true' : 'false');
    } catch {
      // Ignore storage errors
    }
  }

  if (bgmAudio) {
    bgmAudio.muted = val;
    if (val) {
      safePauseMedia(bgmAudio);
    } else if (musicVolume > 0) {
      bgmAudio.volume = musicVolume;
      void safePlayMedia(bgmAudio);
    }
  }
}

export function toggleMusicMuted(): boolean {
  if (musicMuted || musicVolume <= 0) {
    if (musicVolume <= 0) {
      setMusicVolume(DEFAULT_MUSIC_VOLUME);
    } else {
      setMusicMuted(false);
    }
    return false;
  }
  setMusicMuted(true);
  return true;
}

export function startBackgroundMusicIfAllowed(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return Promise.resolve(false);
  }
  if (musicMuted || musicVolume <= 0) {
    return Promise.resolve(false);
  }

  try {
    if (!bgmAudio) {
      bgmAudio = new Audio(BGM_SRC);
      bgmAudio.loop = true;
      bgmAudio.preload = 'auto';
    }
    bgmAudio.volume = musicVolume;
    bgmAudio.muted = musicMuted;

    if (!bgmAudio.paused) {
      return Promise.resolve(true);
    }

    return safePlayMedia(bgmAudio);
  } catch {
    // Graceful fallback
    return Promise.resolve(false);
  }
}

export function stopBackgroundMusic(): void {
  if (!bgmAudio) return;
  safePauseMedia(bgmAudio);
  try {
    bgmAudio.currentTime = 0;
  } catch {
    // Ignore currentTime errors in restricted environments
  }
}

export function __resetAudioForTests(): void {
  if (bgmAudio) {
    stopBackgroundMusic();
    bgmAudio = null;
  }
  audioCtx = null;
  readStoredStates();
}
