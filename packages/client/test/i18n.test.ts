// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { TRANSLATIONS, t } from '../src/i18n/translations';
import { useLanguage } from '../src/hooks/useLanguage';

describe('i18n translations & useLanguage hook', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('has identical translation key sets for English and Indonesian with non-empty strings', () => {
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    const idKeys = Object.keys(TRANSLATIONS.id).sort();

    expect(enKeys.length).toBeGreaterThan(0);
    expect(enKeys).toEqual(idKeys);

    for (const key of enKeys) {
      expect(TRANSLATIONS.en[key as keyof typeof TRANSLATIONS.en].trim().length).toBeGreaterThan(0);
      expect(TRANSLATIONS.id[key as keyof typeof TRANSLATIONS.id].trim().length).toBeGreaterThan(0);
    }
  });

  it('translates keys for en and id and interpolates variables cleanly', () => {
    expect(t('en', 'lobby.singleplayer')).toBe('Singleplayer');
    expect(t('id', 'lobby.singleplayer')).toBe('Main Sendiri');

    expect(t('en', 'spectator.banner', { position: 2 })).toBe('Spectating Game (Queue: #2)');
    expect(t('id', 'spectator.banner', { position: 2 })).toBe('Menonton Game (Antrean Masuk: #2)');

    expect(t('en', 'waiting.seats', { count: 2, max: 4 })).toBe('Player Seats (2 / 4):');
    expect(t('id', 'waiting.seats', { count: 2, max: 4 })).toBe('Kursi Pemain (2 / 4):');
  });

  it('defaults useLanguage() to en when localStorage is empty or invalid', () => {
    const { result } = renderHook(() => useLanguage());
    expect(result.current.language).toBe('en');

    localStorage.setItem('maciok_language', 'fr');
    const { result: invalidResult } = renderHook(() => useLanguage());
    expect(invalidResult.current.language).toBe('en');
  });

  it('reads stored language from localStorage and persists updates under maciok_language', () => {
    localStorage.setItem('maciok_language', 'id');
    const { result } = renderHook(() => useLanguage());
    expect(result.current.language).toBe('id');

    act(() => {
      result.current.setLanguage('en');
    });
    expect(result.current.language).toBe('en');
    expect(localStorage.getItem('maciok_language')).toBe('en');

    act(() => {
      result.current.setLanguage('id');
    });
    expect(result.current.language).toBe('id');
    expect(localStorage.getItem('maciok_language')).toBe('id');
  });
});
