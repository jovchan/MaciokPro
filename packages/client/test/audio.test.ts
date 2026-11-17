// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  playTileClick,
  playTileDiscard,
  playDiceRoll,
  playHuVictory,
  playClaimChime,
  isMuted,
  setMuted,
  toggleMute,
} from '../src/utils/audio';

describe('Web Audio Synthesis', () => {
  beforeEach(() => {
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

    // Now test when muted
    setMuted(true);
    playTileClick();
  });
});
