import { useState, useCallback } from 'react';
import type { Language } from '../i18n/translations.js';

const STORAGE_KEY = 'maciok_language';

function parseLanguage(value: string | null): Language {
  return value === 'id' ? 'id' : 'en';
}

export function useLanguage(): { language: Language; setLanguage: (lang: Language) => void } {
  const [language, setLanguageState] = useState<Language>(() => {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        return parseLanguage(localStorage.getItem(STORAGE_KEY));
      } catch {
        return 'en';
      }
    }
    return 'en';
  });

  const setLanguage = useCallback((lang: Language) => {
    const next: Language = lang === 'id' ? 'id' : 'en';
    setLanguageState(next);
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage write errors in restricted browsing modes
      }
    }
  }, []);

  return { language, setLanguage };
}
