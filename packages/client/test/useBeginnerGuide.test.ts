// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import {
  useBeginnerGuide,
  GAMES_PLAYED_STORAGE_KEY,
  HINTS_OVERRIDE_STORAGE_KEY,
  AUTO_GUIDE_GAME_LIMIT,
} from '../src/hooks/useBeginnerGuide';

describe('useBeginnerGuide Hook', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('enables hints and round prompts for a fresh user (gamesPlayed = 0)', () => {
    const { result } = renderHook(() => useBeginnerGuide());

    expect(AUTO_GUIDE_GAME_LIMIT).toBe(5);
    expect(result.current.gamesPlayed).toBe(0);
    expect(result.current.hintsEnabled).toBe(true);
    expect(result.current.showArrangeHint).toBe(true);
    expect(result.current.showFirstDiscardHint).toBe(true);
  });

  it('keeps hints auto-enabled for games 1 through 5 and auto-disables on game 6 when no manual override exists', () => {
    const { result } = renderHook(() => useBeginnerGuide());

    for (let i = 0; i < 5; i++) {
      act(() => {
        result.current.recordGameStarted();
      });
      expect(result.current.gamesPlayed).toBe(i + 1);
      expect(result.current.hintsEnabled).toBe(true);
      expect(result.current.showArrangeHint).toBe(true);
      expect(result.current.showFirstDiscardHint).toBe(true);
    }

    expect(localStorage.getItem(GAMES_PLAYED_STORAGE_KEY)).toBe('5');

    act(() => {
      result.current.recordGameStarted();
    });

    expect(result.current.gamesPlayed).toBe(6);
    expect(result.current.hintsEnabled).toBe(false);
    expect(result.current.showArrangeHint).toBe(false);
    expect(result.current.showFirstDiscardHint).toBe(false);
    expect(localStorage.getItem(GAMES_PLAYED_STORAGE_KEY)).toBe('6');
  });

  it('allows manually toggling hints OFF during first 5 games and back ON after 5 games', () => {
    const { result } = renderHook(() => useBeginnerGuide());

    act(() => {
      result.current.toggleHints();
    });

    expect(result.current.hintsEnabled).toBe(false);
    expect(localStorage.getItem(HINTS_OVERRIDE_STORAGE_KEY)).toBe('off');

    for (let i = 0; i < 6; i++) {
      act(() => {
        result.current.recordGameStarted();
      });
    }

    expect(result.current.gamesPlayed).toBe(6);
    expect(result.current.hintsEnabled).toBe(false);

    act(() => {
      result.current.toggleHints();
    });

    expect(result.current.hintsEnabled).toBe(true);
    expect(localStorage.getItem(HINTS_OVERRIDE_STORAGE_KEY)).toBe('on');
  });

  it('hides round hints on markArranged / markFirstDiscarded and re-arms them on resetRoundHints', () => {
    const { result } = renderHook(() => useBeginnerGuide());

    act(() => {
      result.current.markArranged();
    });
    expect(result.current.showArrangeHint).toBe(false);
    expect(result.current.showFirstDiscardHint).toBe(true);

    act(() => {
      result.current.markFirstDiscarded();
    });
    expect(result.current.showArrangeHint).toBe(false);
    expect(result.current.showFirstDiscardHint).toBe(false);

    act(() => {
      result.current.resetRoundHints();
    });
    expect(result.current.showArrangeHint).toBe(true);
    expect(result.current.showFirstDiscardHint).toBe(true);
  });

  it('resets round hint flags when recordGameStarted is called and handles invalid stored values safely', () => {
    localStorage.setItem(GAMES_PLAYED_STORAGE_KEY, 'not-a-number');
    localStorage.setItem(HINTS_OVERRIDE_STORAGE_KEY, 'invalid');

    const { result } = renderHook(() => useBeginnerGuide());

    expect(result.current.gamesPlayed).toBe(0);
    expect(result.current.hintsEnabled).toBe(true);

    act(() => {
      result.current.markArranged();
      result.current.markFirstDiscarded();
    });
    expect(result.current.showArrangeHint).toBe(false);
    expect(result.current.showFirstDiscardHint).toBe(false);

    act(() => {
      result.current.recordGameStarted();
    });
    expect(result.current.gamesPlayed).toBe(1);
    expect(result.current.showArrangeHint).toBe(true);
    expect(result.current.showFirstDiscardHint).toBe(true);
  });
});
