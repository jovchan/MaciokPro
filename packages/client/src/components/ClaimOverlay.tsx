import React, { useState, useEffect } from 'react';
import { ClaimActionType, ClaimOptions, Tile } from '@mahcok/shared';
import { TileView } from './TileView.js';
import { Language, t } from '../i18n/translations.js';

export interface ClaimOverlayProps {
  options: ClaimOptions;
  secondsLeft?: number;
  maxSeconds?: number;
  onAction: (action: ClaimActionType, tiles?: Tile[]) => void;
  className?: string;
  showHints?: boolean;
  language?: Language;
}

export const ClaimOverlay: React.FC<ClaimOverlayProps> = ({
  options,
  secondsLeft = 20,
  maxSeconds = 20,
  onAction,
  className = '',
  showHints = false,
  language = 'en',
}) => {
  const [selectingChow, setSelectingChow] = useState(false);

  const { canPong, canKong, canChow, canHu, validChows = [] } = options;

  const optionsSignature = JSON.stringify({
    canPong: Boolean(canPong),
    canKong: Boolean(canKong),
    canChow: Boolean(canChow),
    canHu: Boolean(canHu),
    chows: validChows.map((pair) => pair.map((tile) => tile.id)),
  });

  useEffect(() => {
    setSelectingChow(false);
  }, [optionsSignature]);

  // If no actions can be taken, don't render overlay
  const hasAnyAction = canPong || canKong || canChow || canHu;
  if (!hasAnyAction) {
    return null;
  }

  const claimButtonBaseStyle: React.CSSProperties = {
    minHeight: '44px',
    minWidth: '64px',
    padding: showHints ? '6px 14px' : '10px 16px',
    touchAction: 'manipulation',
    WebkitTapHighlightColor: 'transparent',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  };

  const claimActionColumnStyle: React.CSSProperties = {
    ...claimButtonBaseStyle,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '1px',
    lineHeight: 1.15,
  };

  const claimHintSubLabelStyle: React.CSSProperties = {
    fontSize: '10px',
    fontWeight: 400,
    opacity: 0.85,
    letterSpacing: 'normal',
    lineHeight: 1.15,
    whiteSpace: 'nowrap',
  };

  // Circular progress calculations
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const progressRatio = Math.max(0, Math.min(1, (secondsLeft ?? 0) / (maxSeconds || 20)));
  const strokeDashoffset = circumference * (1 - progressRatio);

  const handleChowClick = () => {
    if (validChows.length > 1) {
      setSelectingChow(true);
    } else if (validChows.length === 1) {
      onAction('chow', validChows[0]);
    } else {
      onAction('chow');
    }
  };

  const handleSelectChowOption = (tiles: Tile[]) => {
    setSelectingChow(false);
    onAction('chow', tiles);
  };

  return (
    <div
      role="region"
      aria-label="Claim Action"
      className={`claim-overlay-container animate-fade-in ${className}`}
      style={{
        position: 'fixed',
        bottom: 'clamp(90px, 20vh, 140px)',
        left: 0,
        right: 0,
        marginLeft: 'auto',
        marginRight: 'auto',
        width: 'max-content',
        maxWidth: 'calc(100vw - 20px)',
        zIndex: 80,
      }}
    >
      <div
        className="claim-overlay-card flex flex-wrap items-center justify-center gap-2"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          padding: '8px 14px',
          borderRadius: '12px',
          background: 'rgba(17, 32, 24, 0.96)',
          backdropFilter: 'blur(8px)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          boxShadow: '0 12px 24px -4px rgba(0, 0, 0, 0.6)',
          maxWidth: '100%',
          boxSizing: 'border-box',
        }}
      >
        {/* Animated Circular Countdown Timer */}
        <div
          style={{
            position: 'relative',
            width: 44,
            height: 44,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
          aria-label={`${secondsLeft} seconds left`}
        >
          <svg width="44" height="44" style={{ transform: 'rotate(-90deg)' }}>
            <circle
              cx="22"
              cy="22"
              r={radius}
              stroke="rgba(255, 255, 255, 0.12)"
              strokeWidth="3"
              fill="transparent"
            />
            <circle
              cx="22"
              cy="22"
              r={radius}
              stroke={secondsLeft <= 5 ? '#ef4444' : '#d97706'}
              strokeWidth="3"
              fill="transparent"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              style={{ transition: 'stroke-dashoffset 0.8s linear, stroke 0.3s' }}
            />
          </svg>
          <span
            style={{
              position: 'absolute',
              fontSize: '14px',
              fontWeight: 600,
              fontVariantNumeric: 'tabular-nums',
              color: secondsLeft <= 5 ? '#f87171' : '#f3f4f6',
            }}
          >
            {secondsLeft}
          </span>
        </div>

        {/* Action Buttons */}
        {selectingChow ? (
          <div
            className="flex flex-wrap items-center gap-2"
            style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}
          >
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#93c5fd' }}>
              {t(language, 'claim.selectChow')}
            </span>
            {validChows.map((chowPair, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Select Chow combination ${idx + 1}`}
                onClick={() => handleSelectChowOption(chowPair)}
                style={{
                  ...claimButtonBaseStyle,
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '4px',
                  backgroundColor: '#1e293b',
                  border: '1px solid #3b82f6',
                  borderRadius: '8px',
                }}
              >
                {chowPair.map((t) => (
                  <TileView key={t.id} tile={t} size="sm" asDiv={true} />
                ))}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSelectingChow(false)}
              style={{
                ...claimButtonBaseStyle,
                borderRadius: '8px',
                backgroundColor: '#374151',
                color: '#e5e7eb',
                fontSize: '13px',
                fontWeight: 500,
                border: '1px solid rgba(255, 255, 255, 0.12)',
              }}
            >
              {t(language, 'common.cancel')}
            </button>
          </div>
        ) : (
          <div
            className="flex flex-wrap items-center gap-2"
            style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}
          >
            {canHu && (
              <button
                type="button"
                onClick={() => onAction('hu')}
                style={{
                  ...claimActionColumnStyle,
                  borderRadius: '8px',
                  backgroundColor: '#b91c1c',
                  color: '#ffffff',
                  fontSize: '15px',
                  fontWeight: 600,
                  letterSpacing: '0.04em',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  boxShadow: '0 2px 8px rgba(0, 0, 0, 0.35)',
                }}
              >
                <span>HU</span>
                {showHints && (
                  <span data-testid="claim-hint-hu" style={claimHintSubLabelStyle}>
                    {t(language, 'claimHints.hu')}
                  </span>
                )}
              </button>
            )}

            {canPong && (
              <button
                type="button"
                onClick={() => onAction('pong')}
                style={{
                  ...claimActionColumnStyle,
                  borderRadius: '8px',
                  backgroundColor: '#1d4ed8',
                  color: '#ffffff',
                  fontSize: '14px',
                  fontWeight: 600,
                  letterSpacing: '0.03em',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                }}
              >
                <span>PONG</span>
                {showHints && (
                  <span data-testid="claim-hint-pong" style={claimHintSubLabelStyle}>
                    {t(language, 'claimHints.pong')}
                  </span>
                )}
              </button>
            )}

            {canKong && (
              <button
                type="button"
                onClick={() => onAction('kong')}
                style={{
                  ...claimActionColumnStyle,
                  borderRadius: '8px',
                  backgroundColor: '#6d28d9',
                  color: '#ffffff',
                  fontSize: '14px',
                  fontWeight: 600,
                  letterSpacing: '0.03em',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                }}
              >
                <span>KONG</span>
                {showHints && (
                  <span data-testid="claim-hint-kong" style={claimHintSubLabelStyle}>
                    {t(language, 'claimHints.kong')}
                  </span>
                )}
              </button>
            )}

            {canChow && (
              <button
                type="button"
                onClick={handleChowClick}
                style={{
                  ...claimActionColumnStyle,
                  borderRadius: '8px',
                  backgroundColor: '#047857',
                  color: '#ffffff',
                  fontSize: '14px',
                  fontWeight: 600,
                  letterSpacing: '0.03em',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                }}
              >
                <span>CHOW</span>
                {showHints && (
                  <span data-testid="claim-hint-chow" style={claimHintSubLabelStyle}>
                    {t(language, 'claimHints.chow')}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => onAction('pass')}
              style={{
                ...claimButtonBaseStyle,
                borderRadius: '8px',
                backgroundColor: '#334155',
                color: '#e2e8f0',
                fontSize: '14px',
                fontWeight: 600,
                border: '1px solid rgba(255, 255, 255, 0.12)',
              }}
            >
              PASS
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
