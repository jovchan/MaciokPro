import React, { useState, useEffect } from 'react';
import { UserIcon } from './icons.js';
import { Language, TranslationKey, t } from '../i18n/translations.js';

export interface NicknameModalProps {
  isOpen: boolean;
  initialNickname?: string;
  onSave: (nickname: string) => void;
  onClose?: () => void;
  isInitial?: boolean;
  language?: Language;
  onLanguageChange?: (lang: Language) => void;
  className?: string;
}

export const NicknameModal: React.FC<NicknameModalProps> = ({
  isOpen,
  initialNickname = '',
  onSave,
  onClose,
  isInitial = false,
  language = 'en',
  onLanguageChange,
  className = '',
}) => {
  const [nickname, setNickname] = useState(initialNickname);
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);

  useEffect(() => {
    setNickname(initialNickname);
    setErrorKey(null);
  }, [initialNickname, isOpen]);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = nickname.trim();
    if (!trimmed) {
      setErrorKey('nickname.errorEmpty');
      return;
    }
    if (trimmed.length > 16) {
      setErrorKey('nickname.errorTooLong');
      return;
    }
    setErrorKey(null);
    onSave(trimmed);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(language, 'nickname.dialogLabel')}
      className={`fixed inset-0 z-50 flex items-center justify-center animate-fade-in ${className}`}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
        padding: '16px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '400px',
          backgroundColor: '#112018',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          borderRadius: '12px',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.6)',
          padding: '24px',
          color: '#f8fafc',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '16px' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 44, borderRadius: '10px', backgroundColor: 'rgba(217, 119, 6, 0.12)', border: '1px solid rgba(217, 119, 6, 0.3)', marginBottom: '8px' }}>
            <UserIcon size={22} color="#f59e0b" strokeWidth={1.5} />
          </div>
          <h2 style={{ fontSize: '18px', fontWeight: 600, margin: '4px 0 2px 0' }}>
            {t(language, isInitial ? 'nickname.titleInitial' : 'nickname.titleEdit')}
          </h2>
          <p style={{ fontSize: '13px', color: '#94a3b8', margin: 0 }}>
            {t(language, isInitial ? 'nickname.subtitleInitial' : 'nickname.subtitleEdit')}
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Language Segmented Toggle (Left = English default, Right = Indonesia) */}
          <div>
            <span
              style={{
                display: 'block',
                fontSize: '12px',
                fontWeight: 600,
                color: '#cbd5e1',
                marginBottom: '6px',
              }}
            >
              {t(language, 'nickname.languageLabel')}
            </span>
            <div
              role="group"
              aria-label="Language"
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '6px',
                backgroundColor: '#0c1611',
                padding: '3px',
                borderRadius: '8px',
                border: '1px solid rgba(255, 255, 255, 0.1)',
              }}
            >
              <button
                type="button"
                aria-pressed={language === 'en'}
                onClick={() => onLanguageChange?.('en')}
                style={{
                  padding: '7px 10px',
                  borderRadius: '6px',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: language === 'en' ? 600 : 500,
                  backgroundColor: language === 'en' ? 'rgba(217, 119, 6, 0.25)' : 'transparent',
                  color: language === 'en' ? '#f59e0b' : '#94a3b8',
                  transition: 'background 0.15s ease, color 0.15s ease',
                }}
              >
                English
              </button>
              <button
                type="button"
                aria-pressed={language === 'id'}
                onClick={() => onLanguageChange?.('id')}
                style={{
                  padding: '7px 10px',
                  borderRadius: '6px',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: language === 'id' ? 600 : 500,
                  backgroundColor: language === 'id' ? 'rgba(217, 119, 6, 0.25)' : 'transparent',
                  color: language === 'id' ? '#f59e0b' : '#94a3b8',
                  transition: 'background 0.15s ease, color 0.15s ease',
                }}
              >
                Indonesia
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="nickname-input"
              style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#cbd5e1', marginBottom: '4px' }}
            >
              {t(language, 'nickname.inputLabel')}
            </label>
            <input
              id="nickname-input"
              type="text"
              value={nickname}
              onChange={(e) => {
                setNickname(e.target.value);
                if (errorKey) setErrorKey(null);
              }}
              placeholder={t(language, 'nickname.placeholder')}
              maxLength={16}
              autoFocus
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: '6px',
                backgroundColor: '#0c1611',
                border: errorKey ? '1px solid #ef4444' : '1px solid rgba(255, 255, 255, 0.15)',
                color: '#f8fafc',
                fontSize: '15px',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
            {errorKey && (
              <span style={{ fontSize: '12px', color: '#ef4444', marginTop: '4px', display: 'block' }}>
                {t(language, errorKey)}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '8px' }}>
            {!isInitial && onClose && (
              <button
                type="button"
                onClick={onClose}
                style={{
                  padding: '8px 16px',
                  borderRadius: '6px',
                  backgroundColor: '#1e293b',
                  color: '#cbd5e1',
                  fontSize: '13px',
                  fontWeight: 500,
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  cursor: 'pointer',
                }}
              >
                {t(language, 'common.cancel')}
              </button>
            )}
            <button
              type="submit"
              style={{
                padding: '8px 20px',
                borderRadius: '6px',
                backgroundColor: '#d97706',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: 500,
                border: 'none',
                cursor: 'pointer',
              }}
            >
              {t(language, isInitial ? 'nickname.saveAndPlay' : 'nickname.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
