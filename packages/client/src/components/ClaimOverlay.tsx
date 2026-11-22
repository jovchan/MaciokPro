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
          borderRadius: '24px',
          background: 'rgba(15, 23, 42, 0.95)',
          backdropFilter: 'blur(8px)',
          border: '1px solid rgba(255, 255, 255, 0.15)',
          boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.4)',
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
              stroke="rgba(255, 255, 255, 0.15)"
              strokeWidth="3.5"
              fill="transparent"
            />
            <circle
              cx="22"
              cy="22"
              r={radius}
              stroke={secondsLeft <= 5 ? '#ef4444' : '#f59e0b'}
              strokeWidth="3.5"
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
              fontWeight: 800,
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
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  fontSize: '16px',
                  fontWeight: 900,
                  letterSpacing: '0.05em',
                  border: '2px solid #f87171',
                  boxShadow: '0 0 14px rgba(220, 38, 38, 0.7)',
                  cursor: 'pointer',
                }}
              >
                HU! 🀄
              </button>
            )}

            {canPong && (
              <button
                type="button"
                onClick={() => onAction('pong')}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  fontSize: '15px',
                  fontWeight: 800,
                  letterSpacing: '0.05em',
                  border: 'none',
                  boxShadow: '0 4px 6px rgba(37, 99, 235, 0.3)',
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
                  backgroundColor: '#7c3aed',
                  color: '#ffffff',
                  fontSize: '15px',
                  fontWeight: 800,
                  letterSpacing: '0.05em',
                  border: 'none',
                  boxShadow: '0 4px 6px rgba(124, 58, 237, 0.3)',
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
                  backgroundColor: '#059669',
                  color: '#ffffff',
                  fontSize: '15px',
                  fontWeight: 800,
                  letterSpacing: '0.05em',
                  border: 'none',
                  boxShadow: '0 4px 6px rgba(5, 150, 105, 0.3)',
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
                backgroundColor: '#374151',
                color: '#d1d5db',
                fontSize: '14px',
                fontWeight: 700,
                border: '1px solid rgba(255, 255, 255, 0.1)',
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
