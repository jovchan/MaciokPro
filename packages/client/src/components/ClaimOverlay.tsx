import React, { useState, useEffect } from 'react';
import { ClaimActionType, ClaimOptions, Tile } from '@mahcok/shared';
import { TileView } from './TileView.js';

export interface ClaimOverlayProps {
  options: ClaimOptions;
  secondsLeft?: number;
  maxSeconds?: number;
  onAction: (action: ClaimActionType, tiles?: Tile[]) => void;
  className?: string;
}

export const ClaimOverlay: React.FC<ClaimOverlayProps> = ({
  options,
  secondsLeft = 20,
  maxSeconds = 20,
  onAction,
  className = '',
}) => {
  const [selectingChow, setSelectingChow] = useState(false);

  useEffect(() => {
    setSelectingChow(false);
  }, [options]);

  const { canPong, canKong, canChow, canHu, validChows = [] } = options;

  // If no actions can be taken, don't render overlay
  const hasAnyAction = canPong || canKong || canChow || canHu;
  if (!hasAnyAction) {
    return null;
  }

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
        zIndex: 60,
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
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#93c5fd' }}>Select Chow:</span>
            {validChows.map((chowPair, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Select Chow combination ${idx + 1}`}
                onClick={() => handleSelectChowOption(chowPair)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '2px',
                  padding: '4px 6px',
                  backgroundColor: '#1e293b',
                  border: '1px solid #3b82f6',
                  borderRadius: '6px',
                  cursor: 'pointer',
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
                padding: '6px 12px',
                borderRadius: '8px',
                backgroundColor: '#374151',
                color: '#e5e7eb',
                fontSize: '12px',
                fontWeight: 600,
                border: 'none',
                cursor: 'pointer',
              }}
            >
              Cancel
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
                  padding: '8px 18px',
                  borderRadius: '8px',
                  backgroundColor: '#b91c1c',
                  color: '#ffffff',
                  fontSize: '15px',
                  fontWeight: 600,
                  letterSpacing: '0.04em',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  boxShadow: '0 2px 8px rgba(185, 28, 28, 0.4)',
                  cursor: 'pointer',
                }}
              >
                HU
              </button>
            )}

            {canPong && (
              <button
                type="button"
                onClick={() => onAction('pong')}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  backgroundColor: '#1d4ed8',
                  color: '#ffffff',
                  fontSize: '14px',
                  fontWeight: 600,
                  letterSpacing: '0.03em',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  cursor: 'pointer',
                }}
              >
                PONG
              </button>
            )}

            {canKong && (
              <button
                type="button"
                onClick={() => onAction('kong')}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  backgroundColor: '#6d28d9',
                  color: '#ffffff',
                  fontSize: '14px',
                  fontWeight: 600,
                  letterSpacing: '0.03em',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  cursor: 'pointer',
                }}
              >
                KONG
              </button>
            )}

            {canChow && (
              <button
                type="button"
                onClick={handleChowClick}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  backgroundColor: '#047857',
                  color: '#ffffff',
                  fontSize: '14px',
                  fontWeight: 600,
                  letterSpacing: '0.03em',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  cursor: 'pointer',
                }}
              >
                CHOW
              </button>
            )}

            <button
              type="button"
              onClick={() => onAction('pass')}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                backgroundColor: '#334155',
                color: '#e2e8f0',
                fontSize: '14px',
                fontWeight: 600,
                border: '1px solid rgba(255, 255, 255, 0.12)',
                cursor: 'pointer',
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
