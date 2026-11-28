import React from 'react';
import { Tile, Wind } from '@mahcok/shared';
import { TileView } from './TileView.js';
import { BoxIcon } from './icons.js';
import { Language, TranslationKey, t } from '../i18n/translations.js';

export interface TableCenterProps {
  tableWind?: Wind;
  wallCount: number;
  currentTurnSeat: number;
  mySeat?: number;
  turnSecondsLeft?: number;
  maxTurnSeconds?: number;
  lastDiscard?: Tile | null;
  lastDiscardSeat?: number | null;
  discards?: Tile[] | Record<number, Tile[]>;
  playerNames?: Record<number, string>;
  language?: Language;
  className?: string;
}

const WIND_META: Record<Wind, { kanji: string; key: TranslationKey }> = {
  east: { kanji: '東', key: 'wind.east' },
  south: { kanji: '南', key: 'wind.south' },
  west: { kanji: '西', key: 'wind.west' },
  north: { kanji: '北', key: 'wind.north' },
};

export const TableCenter: React.FC<TableCenterProps> = ({
  tableWind = 'east',
  wallCount = 0,
  currentTurnSeat,
  mySeat,
  turnSecondsLeft,
  maxTurnSeconds = 60,
  lastDiscard = null,
  lastDiscardSeat = null,
  discards = [],
  playerNames = {},
  language = 'en',
  className = '',
}) => {
  // Normalize discards array
  let flattenedDiscards: Tile[] = [];
  if (Array.isArray(discards)) {
    flattenedDiscards = discards;
  } else if (typeof discards === 'object' && discards !== null) {
    flattenedDiscards = Object.values(discards).flat();
  }

  const isMyTurn = mySeat !== undefined && currentTurnSeat === mySeat;
  const currentTurnName =
    isMyTurn
      ? t(language, 'table.yourTurn')
      : playerNames[currentTurnSeat] || t(language, 'common.playerNum', { num: currentTurnSeat + 1 });

  const currentWindMeta = WIND_META[tableWind] || WIND_META.east;
  const currentWindLabel = t(language, currentWindMeta.key);

  // Timer ring calculations
  const timerRadius = 16;
  const timerCircumference = 2 * Math.PI * timerRadius;
  const currentSecs = turnSecondsLeft ?? maxTurnSeconds;
  const timerRatio = Math.max(0, Math.min(1, currentSecs / maxTurnSeconds));
  const timerOffset = timerCircumference * (1 - timerRatio);

  return (
    <div
      role="region"
      aria-label={t(language, 'table.centerLabel')}
      className={`table-center flex flex-col items-center justify-center select-none ${className}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        padding: '12px',
        maxWidth: '480px',
        width: '100%',
        margin: '0 auto',
      }}
    >
      {/* Central Compass & Match Info Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          background: 'linear-gradient(135deg, rgba(22, 42, 32, 0.94) 0%, rgba(12, 24, 18, 0.94) 100%)',
          backdropFilter: 'blur(8px)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          borderRadius: '12px',
          padding: '8px 16px',
          boxShadow: '0 4px 16px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.1)',
        }}
      >
        {/* Table Wind Badge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: '8px',
              background: 'linear-gradient(135deg, rgba(217, 119, 6, 0.3) 0%, rgba(217, 119, 6, 0.1) 100%)',
              color: '#fbbf24',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 600,
              fontSize: '15px',
              border: '1px solid rgba(245, 158, 11, 0.45)',
              boxShadow: '0 2px 8px rgba(217, 119, 6, 0.25)',
            }}
          >
            {currentWindMeta.kanji}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '10px', color: '#94a3b8', lineHeight: 1.2, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {t(language, 'table.round')}
            </span>
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#f8fafc' }}>
              {currentWindLabel}
            </span>
          </div>
        </div>

        {/* Turn Status & Timer */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: '10px', color: '#94a3b8', display: 'block', lineHeight: 1.2, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {t(language, 'table.turn')}
            </span>
            <span
              style={{
                fontSize: '13px',
                fontWeight: 600,
                color: isMyTurn ? '#34d399' : '#e2e8f0',
                textShadow: isMyTurn ? '0 0 8px rgba(52, 211, 153, 0.4)' : 'none',
              }}
            >
              {currentTurnName}
            </span>
          </div>

          {turnSecondsLeft !== undefined && (
            <div
              style={{
                position: 'relative',
                width: 36,
                height: 36,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="36" height="36" style={{ transform: 'rotate(-90deg)', filter: currentSecs <= 3 ? 'drop-shadow(0 0 4px #ef4444)' : 'none' }}>
                <circle
                  cx="18"
                  cy="18"
                  r={timerRadius}
                  stroke="rgba(255, 255, 255, 0.1)"
                  strokeWidth="2.5"
                  fill="transparent"
                />
                <circle
                  cx="18"
                  cy="18"
                  r={timerRadius}
                  stroke={currentSecs <= 3 ? '#ef4444' : '#10b981'}
                  strokeWidth="2.5"
                  fill="transparent"
                  strokeDasharray={timerCircumference}
                  strokeDashoffset={timerOffset}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 0.8s linear, stroke 0.3s' }}
                />
              </svg>
              <span
                style={{
                  position: 'absolute',
                  fontSize: '12px',
                  fontWeight: 600,
                  fontVariantNumeric: 'tabular-nums',
                  color: currentSecs <= 3 ? '#f87171' : '#f8fafc',
                }}
              >
                {currentSecs}
              </span>
            </div>
          )}
        </div>

        {/* Remaining Wall Count */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div
            style={{
              width: 26,
              height: 26,
              borderRadius: '6px',
              backgroundColor: 'rgba(255, 255, 255, 0.06)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <BoxIcon size={14} color="#94a3b8" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '10px', color: '#94a3b8', lineHeight: 1.2, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {t(language, 'table.wallRemaining')}
            </span>
            <span style={{ fontSize: '14px', fontWeight: 600, color: '#f8fafc', fontVariantNumeric: 'tabular-nums' }}>
              {wallCount}
            </span>
          </div>
        </div>
      </div>

      {/* Discard Pool Area */}
      <div
        className="discard-pool"
        style={{
          width: '100%',
          minHeight: '100px',
          maxHeight: 'min(170px, 24vh)',
          overflowY: 'auto',
          padding: '10px',
          background: 'radial-gradient(ellipse at center, rgba(14, 32, 22, 0.7) 0%, rgba(8, 18, 12, 0.85) 100%)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          boxShadow: 'inset 0 2px 10px rgba(0, 0, 0, 0.55)',
          borderRadius: '10px',
          display: 'grid',
          gap: '5px',
          alignContent: 'start',
          justifyItems: 'center',
        }}
      >
        {flattenedDiscards.length === 0 ? (
          <div
            style={{
              gridColumn: '1 / -1',
              height: '80px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'rgba(255, 255, 255, 0.25)',
              fontSize: '12px',
            }}
          >
            {t(language, 'table.noDiscards')}
          </div>
        ) : (
          flattenedDiscards.map((tile, idx) => {
            const isLatest = lastDiscard
              ? lastDiscard.id === tile.id
              : idx === flattenedDiscards.length - 1;
            return (
              <TileView
                key={`${tile.id}-${idx}`}
                tile={tile}
                size="sm"
                isLastDiscard={isLatest}
                className={isLatest ? 'last-discard-pulse' : undefined}
              />
            );
          })
        )}
      </div>
    </div>
  );
};
