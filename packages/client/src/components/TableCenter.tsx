import React from 'react';
import { Tile, Wind } from '@mahcok/shared';
import { TileView } from './TileView.js';
import { BoxIcon } from './icons.js';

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
  className?: string;
}

const WIND_LABELS: Record<Wind, { kanji: string; label: string }> = {
  east: { kanji: '東', label: 'East' },
  south: { kanji: '南', label: 'South' },
  west: { kanji: '西', label: 'West' },
  north: { kanji: '北', label: 'North' },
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
      ? 'Your Turn'
      : playerNames[currentTurnSeat] || `Player ${currentTurnSeat + 1}`;

  const currentWindInfo = WIND_LABELS[tableWind] || { kanji: '東', label: 'East' };

  // Timer ring calculations
  const timerRadius = 16;
  const timerCircumference = 2 * Math.PI * timerRadius;
  const currentSecs = turnSecondsLeft ?? maxTurnSeconds;
  const timerRatio = Math.max(0, Math.min(1, currentSecs / maxTurnSeconds));
  const timerOffset = timerCircumference * (1 - timerRatio);

  return (
    <div
      role="region"
      aria-label="Mahjong Table Center"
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
          backgroundColor: 'rgba(15, 26, 20, 0.85)',
          backdropFilter: 'blur(6px)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: '10px',
          padding: '6px 14px',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.25)',
        }}
      >
        {/* Table Wind Badge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div
            style={{
              width: 26,
              height: 26,
              borderRadius: '6px',
              backgroundColor: 'rgba(217, 119, 6, 0.2)',
              color: '#fbbf24',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 600,
              fontSize: '13px',
              border: '1px solid rgba(217, 119, 6, 0.35)',
            }}
          >
            {currentWindInfo.kanji}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '10px', color: '#64748b', lineHeight: 1.2 }}>Ronde</span>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#f3f4f6' }}>
              {currentWindInfo.label}
            </span>
          </div>
        </div>

        {/* Turn Status & Timer */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: '10px', color: '#64748b', display: 'block', lineHeight: 1.2 }}>
              Giliran
            </span>
            <span
              style={{
                fontSize: '12px',
                fontWeight: 600,
                color: isMyTurn ? '#34d399' : '#e2e8f0',
              }}
            >
              {currentTurnName}
            </span>
          </div>

          {turnSecondsLeft !== undefined && (
            <div
              style={{
                position: 'relative',
                width: 34,
                height: 34,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="34" height="34" style={{ transform: 'rotate(-90deg)' }}>
                <circle
                  cx="17"
                  cy="17"
                  r={timerRadius}
                  stroke="rgba(255, 255, 255, 0.08)"
                  strokeWidth="2.5"
                  fill="transparent"
                />
                <circle
                  cx="17"
                  cy="17"
                  r={timerRadius}
                  stroke={currentSecs <= 3 ? '#ef4444' : '#10b981'}
                  strokeWidth="2.5"
                  fill="transparent"
                  strokeDasharray={timerCircumference}
                  strokeDashoffset={timerOffset}
                  strokeLinecap="round"
                />
              </svg>
              <span
                style={{
                  position: 'absolute',
                  fontSize: '11px',
                  fontWeight: 600,
                  fontVariantNumeric: 'tabular-nums',
                  color: currentSecs <= 3 ? '#ef4444' : '#f3f4f6',
                }}
              >
                {currentSecs}
              </span>
            </div>
          )}
        </div>

        {/* Remaining Wall Count */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <BoxIcon size={14} color="#64748b" />
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '10px', color: '#64748b', lineHeight: 1.2 }}>Wall: Sisa</span>
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#f3f4f6', fontVariantNumeric: 'tabular-nums' }}>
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
          padding: '8px',
          display: 'grid',
          gap: '4px',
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
            Belum ada buangan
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
