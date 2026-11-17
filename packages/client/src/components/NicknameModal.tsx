import React, { useState, useEffect } from 'react';

export interface NicknameModalProps {
  isOpen: boolean;
  initialNickname?: string;
  onSave: (nickname: string) => void;
  onClose?: () => void;
  isInitial?: boolean;
  className?: string;
}

export const NicknameModal: React.FC<NicknameModalProps> = ({
  isOpen,
  initialNickname = '',
  onSave,
  onClose,
  isInitial = false,
  className = '',
}) => {
  const [nickname, setNickname] = useState(initialNickname);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setNickname(initialNickname);
    setError(null);
  }, [initialNickname, isOpen]);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = nickname.trim();
    if (!trimmed) {
      setError('Nama panggilan tidak boleh kosong.');
      return;
    }
    if (trimmed.length > 16) {
      setError('Nama maksimal 16 karakter.');
      return;
    }
    setError(null);
    onSave(trimmed);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Atur Nama Panggilan"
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
          backgroundColor: '#0f172a',
          border: '1px solid rgba(255, 255, 255, 0.15)',
          borderRadius: '16px',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
          padding: '24px',
          color: '#f8fafc',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '16px' }}>
          <span style={{ fontSize: '32px' }}>🀄</span>
          <h2 style={{ fontSize: '20px', fontWeight: 800, margin: '6px 0 2px 0' }}>
            {isInitial ? 'Masukkan Nama Panggilan' : 'Ubah Nama Panggilan'}
          </h2>
          <p style={{ fontSize: '13px', color: '#94a3b8', margin: 0 }}>
            {isInitial
              ? 'Tentukan nama panggilan Anda sebelum mulai bermain.'
              : 'Pilih nama baru yang akan dilihat pemain lain.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label
              htmlFor="nickname-input"
              style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}
            >
              Nama Panggilan (Maks. 16 Karakter)
            </label>
            <input
              id="nickname-input"
              type="text"
              value={nickname}
              onChange={(e) => {
                setNickname(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Nama kamu (nama panggilan)..."
              maxLength={16}
              autoFocus
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: '8px',
                backgroundColor: '#1e293b',
                border: error ? '1px solid #ef4444' : '1px solid #475569',
                color: '#f8fafc',
                fontSize: '15px',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
            {error && (
              <span style={{ fontSize: '12px', color: '#ef4444', marginTop: '4px', display: 'block' }}>
                {error}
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
                  borderRadius: '8px',
                  backgroundColor: '#334155',
                  color: '#cbd5e1',
                  fontSize: '14px',
                  fontWeight: 600,
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                Batal
              </button>
            )}
            <button
              type="submit"
              style={{
                padding: '8px 20px',
                borderRadius: '8px',
                backgroundColor: '#16a34a',
                color: '#ffffff',
                fontSize: '14px',
                fontWeight: 700,
                border: 'none',
                boxShadow: '0 2px 8px rgba(22, 163, 74, 0.4)',
                cursor: 'pointer',
              }}
            >
              {isInitial ? 'Simpan & Mulai' : 'Simpan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
