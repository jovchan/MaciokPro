import { useState, useCallback } from 'react';

export const GAMES_PLAYED_STORAGE_KEY = 'maciok_games_played';
export const HINTS_OVERRIDE_STORAGE_KEY = 'maciok_hints_override';
export const AUTO_GUIDE_GAME_LIMIT = 5;

type HintsOverride = 'on' | 'off' | null;

export interface BeginnerGuideState {
  hintsEnabled: boolean;
  toggleHints: () => void;
  gamesPlayed: number;
  recordGameStarted: () => void;
  showArrangeHint: boolean;
  markArranged: () => void;
  showFirstDiscardHint: boolean;
  markFirstDiscarded: () => void;
  resetRoundHints: () => void;
}

function readStorage(key: string): string | null {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null;
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage write errors in restricted browsing modes
  }
}

function parseGamesPlayed(raw: string | null): number {
  if (raw === null) return 0;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return 0;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 0) return 0;
  return parsed;
}

function parseHintsOverride(raw: string | null): HintsOverride {
  if (raw === 'on' || raw === 'off') {
    return raw;
  }
  return null;
}

export function useBeginnerGuide(): BeginnerGuideState {
  const [gamesPlayed, setGamesPlayed] = useState<number>(() =>
    parseGamesPlayed(readStorage(GAMES_PLAYED_STORAGE_KEY))
  );

  const [hintsOverride, setHintsOverride] = useState<HintsOverride>(() =>
    parseHintsOverride(readStorage(HINTS_OVERRIDE_STORAGE_KEY))
  );

  const [hasArranged, setHasArranged] = useState<boolean>(false);
  const [hasFirstDiscarded, setHasFirstDiscarded] = useState<boolean>(false);

  const hintsEnabled =
    hintsOverride === 'on'
      ? true
      : hintsOverride === 'off'
        ? false
        : gamesPlayed <= AUTO_GUIDE_GAME_LIMIT;

  const toggleHints = useCallback(() => {
    setHintsOverride((prev) => {
      const currentlyEnabled =
        prev === 'on'
          ? true
          : prev === 'off'
            ? false
            : gamesPlayed <= AUTO_GUIDE_GAME_LIMIT;
      const next: 'on' | 'off' = currentlyEnabled ? 'off' : 'on';
      writeStorage(HINTS_OVERRIDE_STORAGE_KEY, next);
      return next;
    });
  }, [gamesPlayed]);

  const recordGameStarted = useCallback(() => {
    setGamesPlayed((prev) => {
      const next = prev + 1;
      writeStorage(GAMES_PLAYED_STORAGE_KEY, String(next));
      return next;
    });
    setHasArranged(false);
    setHasFirstDiscarded(false);
  }, []);

  const markArranged = useCallback(() => {
    setHasArranged(true);
  }, []);

  const markFirstDiscarded = useCallback(() => {
    setHasFirstDiscarded(true);
  }, []);

  const resetRoundHints = useCallback(() => {
    setHasArranged(false);
    setHasFirstDiscarded(false);
  }, []);

  return {
    hintsEnabled,
    toggleHints,
    gamesPlayed,
    recordGameStarted,
    showArrangeHint: hintsEnabled && !hasArranged,
    markArranged,
    showFirstDiscardHint: hintsEnabled && !hasFirstDiscarded,
    markFirstDiscarded,
    resetRoundHints,
  };
}
