// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePlayerProfile } from '../src/hooks/usePlayerProfile';

describe('usePlayerProfile Hook', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('prompts onboarding if no nickname is stored in cache', () => {
    const { result } = renderHook(() => usePlayerProfile());
    expect(result.current.hasProfile).toBe(false);
    expect(result.current.nickname).toBe('');
    expect(result.current.isEditing).toBe(true);
  });

  it('loads existing nickname from localStorage', () => {
    localStorage.setItem('mahcok_nickname', 'ExistingPlayer');
    const { result } = renderHook(() => usePlayerProfile());
    expect(result.current.hasProfile).toBe(true);
    expect(result.current.nickname).toBe('ExistingPlayer');
    expect(result.current.isEditing).toBe(false);
  });

  it('saves nickname to localStorage and allows editing anytime', () => {
    const { result } = renderHook(() => usePlayerProfile());
    act(() => {
      result.current.setNickname('Jovia');
    });
    expect(result.current.hasProfile).toBe(true);
    expect(result.current.nickname).toBe('Jovia');
    expect(localStorage.getItem('mahcok_nickname')).toBe('Jovia');

    act(() => {
      result.current.setNickname('MahcokKing');
    });
    expect(result.current.nickname).toBe('MahcokKing');
    expect(localStorage.getItem('mahcok_nickname')).toBe('MahcokKing');
  });

  it('allows toggling isEditing state', () => {
    const { result } = renderHook(() => usePlayerProfile());
    act(() => {
      result.current.setIsEditing(false);
    });
    expect(result.current.isEditing).toBe(false);

    act(() => {
      result.current.setIsEditing(true);
    });
    expect(result.current.isEditing).toBe(true);
  });
});
