import { useState, useCallback } from 'react';

const STORAGE_KEY = 'mahcok_nickname';

export interface PlayerProfile {
  nickname: string;
  setNickname: (name: string) => void;
  hasProfile: boolean;
  isEditing: boolean;
  setIsEditing: (editing: boolean) => void;
}

export function usePlayerProfile(): PlayerProfile {
  const [nickname, setNicknameState] = useState<string>(() => {
    if (typeof window !== 'undefined' && window.localStorage) {
      return localStorage.getItem(STORAGE_KEY) || '';
    }
    return '';
  });

  const [isEditing, setIsEditing] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.localStorage) {
      const stored = localStorage.getItem(STORAGE_KEY);
      return !stored || stored.trim().length === 0;
    }
    return true;
  });

  const setNickname = useCallback((name: string) => {
    const clean = name.trim();
    setNicknameState(clean);
    if (typeof window !== 'undefined' && window.localStorage) {
      if (clean.length > 0) {
        localStorage.setItem(STORAGE_KEY, clean);
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
  }, []);

  const hasProfile = Boolean(nickname && nickname.trim().length > 0);

  return {
    nickname,
    setNickname,
    hasProfile,
    isEditing,
    setIsEditing,
  };
}
