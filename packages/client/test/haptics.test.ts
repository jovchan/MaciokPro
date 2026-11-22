// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { triggerHaptic, HAPTIC_PATTERNS } from '../src/utils/haptics';

describe('haptics utility', () => {
  let vibrateMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vibrateMock = vi.fn();
    Object.defineProperty(navigator, 'vibrate', {
      value: vibrateMock,
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('triggers "turn" haptic with [40, 60, 40] ms pattern', () => {
    triggerHaptic('turn');
    expect(vibrateMock).toHaveBeenCalledWith([40, 60, 40]);
  });

  it('triggers "claim" haptic with [80, 50, 80] ms pattern', () => {
    triggerHaptic('claim');
    expect(vibrateMock).toHaveBeenCalledWith([80, 50, 80]);
  });

  it('triggers "click" haptic with [20] ms pattern', () => {
    triggerHaptic('click');
    expect(vibrateMock).toHaveBeenCalledWith([20]);
  });

  it('handles exceptions thrown by navigator.vibrate gracefully', () => {
    vibrateMock.mockImplementation(() => {
      throw new Error('NotAllowedError: user gesture required');
    });

    expect(() => triggerHaptic('click')).not.toThrow();
  });

  it('safely no-ops if navigator.vibrate is undefined or not a function', () => {
    Object.defineProperty(navigator, 'vibrate', {
      value: undefined,
      writable: true,
      configurable: true,
    });

    expect(() => triggerHaptic('turn')).not.toThrow();
  });
});
