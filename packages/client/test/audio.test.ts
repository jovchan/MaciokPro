// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  playTileClick,
  playTileDiscard,
  playDiceRoll,
  playHuVictory,
  playClaimChime,
  playYourTurn,
  isMuted,
  setMuted,
  toggleMute,
  DEFAULT_MUSIC_VOLUME,
  MUSIC_VOLUME_STORAGE_KEY,
  MUSIC_MUTED_STORAGE_KEY,
  BGM_SRC,
  getMusicVolume,
  setMusicVolume,
  isMusicMuted,
  setMusicMuted,
  toggleMusicMuted,
  startBackgroundMusicIfAllowed,
  stopBackgroundMusic,
  __resetAudioForTests,
} from '../src/utils/audio';

describe('Web Audio Synthesis', () => {
  beforeEach(() => {
    localStorage.clear();
    __resetAudioForTests();
    setMuted(false);
  });

  it('manages mute state correctly', () => {
    expect(isMuted()).toBe(false);
    expect(toggleMute()).toBe(true);
    expect(isMuted()).toBe(true);
    setMuted(false);
    expect(isMuted()).toBe(false);
  });

  it('gracefully handles missing AudioContext in jsdom without throwing', () => {
    expect(() => playTileClick()).not.toThrow();
    expect(() => playTileDiscard()).not.toThrow();
    expect(() => playDiceRoll()).not.toThrow();
    expect(() => playHuVictory()).not.toThrow();
    expect(() => playClaimChime()).not.toThrow();
    expect(() => playYourTurn()).not.toThrow();
  });

  it('synthesizes sounds when AudioContext is present', () => {
    const mockGainNode = {
      gain: {
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn(),
        value: 1,
      },
      connect: vi.fn(),
    };

    const mockOscillatorNode = {
      type: 'sine',
      frequency: {
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
        value: 440,
      },
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    };

    const mockAudioContext = {
      state: 'running',
      currentTime: 0,
      destination: {},
      createGain: vi.fn(() => mockGainNode),
      createOscillator: vi.fn(() => mockOscillatorNode),
      createBuffer: vi.fn(() => ({
        getChannelData: vi.fn(() => new Float32Array(1024)),
      })),
      createBufferSource: vi.fn(() => ({
        buffer: null,
        connect: vi.fn(),
        start: vi.fn(),
      })),
      resume: vi.fn().mockResolvedValue(undefined),
    };

    // @ts-expect-error Mocking window AudioContext
    window.AudioContext = vi.fn(() => mockAudioContext);

    expect(() => playTileClick()).not.toThrow();
    expect(() => playTileDiscard()).not.toThrow();
    expect(() => playDiceRoll()).not.toThrow();
    expect(() => playHuVictory()).not.toThrow();
    expect(() => playClaimChime()).not.toThrow();
    expect(() => playYourTurn()).not.toThrow();

    // Verify playYourTurn synthesizes oscillators when unmuted and skips when muted
    mockAudioContext.createOscillator.mockClear();
    playYourTurn();
    expect(mockAudioContext.createOscillator).toHaveBeenCalledTimes(2);

    // Now test when muted
    setMuted(true);
    mockAudioContext.createOscillator.mockClear();
    playTileClick();
    playYourTurn();
    expect(mockAudioContext.createOscillator).not.toHaveBeenCalled();
  });
});

describe('Background Music Controller', () => {
  beforeEach(() => {
    localStorage.clear();
    __resetAudioForTests();
  });

  it('defaults music volume to 0.3, persists updates, and clamps out-of-range values', () => {
    expect(DEFAULT_MUSIC_VOLUME).toBe(0.3);
    expect(BGM_SRC).toBe('/chinese-song.mp3');
    expect(getMusicVolume()).toBe(0.3);

    setMusicVolume(0.65);
    expect(getMusicVolume()).toBe(0.65);
    expect(localStorage.getItem(MUSIC_VOLUME_STORAGE_KEY)).toBe('0.65');

    setMusicVolume(-0.5);
    expect(getMusicVolume()).toBe(0);
    expect(localStorage.getItem(MUSIC_VOLUME_STORAGE_KEY)).toBe('0');

    setMusicVolume(1.8);
    expect(getMusicVolume()).toBe(1);
    expect(localStorage.getItem(MUSIC_VOLUME_STORAGE_KEY)).toBe('1');
  });

  it('flips music mute state via toggleMusicMuted and persists to maciok_music_muted', () => {
    expect(isMusicMuted()).toBe(false);

    expect(toggleMusicMuted()).toBe(true);
    expect(isMusicMuted()).toBe(true);
    expect(localStorage.getItem(MUSIC_MUTED_STORAGE_KEY)).toBe('true');

    expect(toggleMusicMuted()).toBe(false);
    expect(isMusicMuted()).toBe(false);
    expect(localStorage.getItem(MUSIC_MUTED_STORAGE_KEY)).toBe('false');
  });

  it('restores DEFAULT_MUSIC_VOLUME on single toggleMusicMuted when volume was set to 0', () => {
    setMusicVolume(0);
    expect(getMusicVolume()).toBe(0);
    expect(isMusicMuted()).toBe(false);

    expect(toggleMusicMuted()).toBe(false);
    expect(isMusicMuted()).toBe(false);
    expect(getMusicVolume()).toBe(DEFAULT_MUSIC_VOLUME);
    expect(localStorage.getItem(MUSIC_VOLUME_STORAGE_KEY)).toBe(String(DEFAULT_MUSIC_VOLUME));
  });

  it('starts looping BGM at configured volume and handles playback/pause safely', () => {
    const mockPlay = vi.fn().mockRejectedValue(new Error('Autoplay blocked'));
    const mockPause = vi.fn();
    const mockInstance = {
      src: '',
      loop: false,
      preload: '',
      volume: 1,
      muted: false,
      paused: true,
      currentTime: 5,
      play: mockPlay,
      pause: mockPause,
    };

    const originalAudio = window.Audio;
    // @ts-expect-error Mocking Audio constructor
    window.Audio = vi.fn((src: string) => {
      mockInstance.src = src;
      return mockInstance;
    });

    try {
      startBackgroundMusicIfAllowed();
      expect(window.Audio).toHaveBeenCalledWith('/chinese-song.mp3');
      expect(mockInstance.loop).toBe(true);
      expect(mockInstance.volume).toBe(0.3);
      expect(mockPlay).toHaveBeenCalledTimes(1);

      setMusicMuted(true);
      expect(mockInstance.muted).toBe(true);
      expect(mockPause).toHaveBeenCalled();

      stopBackgroundMusic();
      expect(mockInstance.currentTime).toBe(0);
    } finally {
      window.Audio = originalAudio;
    }
  });

  it('resolves startBackgroundMusicIfAllowed to true when play() resolves and false when play() rejects with NotAllowedError', async () => {
    const notAllowedError = Object.assign(new Error('Autoplay blocked by browser policy'), {
      name: 'NotAllowedError',
    });
    const mockPlay = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(notAllowedError);
    const mockInstance = {
      src: '',
      loop: false,
      preload: '',
      volume: 1,
      muted: false,
      paused: true,
      currentTime: 0,
      play: mockPlay,
      pause: vi.fn(),
    };

    const originalAudio = window.Audio;
    // @ts-expect-error Mocking Audio constructor
    window.Audio = vi.fn((src: string) => {
      mockInstance.src = src;
      return mockInstance;
    });

    try {
      await expect(startBackgroundMusicIfAllowed()).resolves.toBe(true);
      expect(mockPlay).toHaveBeenCalledTimes(1);

      await expect(startBackgroundMusicIfAllowed()).resolves.toBe(false);
      expect(mockPlay).toHaveBeenCalledTimes(2);
    } finally {
      window.Audio = originalAudio;
    }
  });
});
