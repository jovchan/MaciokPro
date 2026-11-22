export type HapticType = 'turn' | 'claim' | 'click';

export const HAPTIC_PATTERNS: Record<HapticType, number[]> = {
  turn: [40, 60, 40],
  claim: [80, 50, 80],
  click: [20],
};

/**
 * Safely triggers mobile tactile / haptic feedback using navigator.vibrate if available.
 *
 * Patterns:
 * - 'turn': [40, 60, 40]ms (gentle double buzz when turn begins)
 * - 'claim': [80, 50, 80]ms (urgent alert pattern when claim opportunity arises)
 * - 'click': [20]ms (subtle tactile click on tile selection/actions)
 */
export function triggerHaptic(type: HapticType): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return;
  }

  if (typeof navigator.vibrate !== 'function') {
    return;
  }

  try {
    const pattern = HAPTIC_PATTERNS[type];
    if (pattern) {
      navigator.vibrate(pattern);
    }
  } catch {
    // Gracefully catch user interaction restrictions, missing permissions, or browser limitations
  }
}
