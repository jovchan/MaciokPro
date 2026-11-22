import React from 'react';
import { Tile, Wind } from '@mahcok/shared';
import { TileView } from './TileView.js';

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
          backgroundColor: 'rgba(10, 30, 20, 0.75)',
          backdropFilter: 'blur(6px)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: '12px',
          padding: '6px 14px',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
        }}
      >
        {/* Table Wind Badge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: '50%',
              backgroundColor: '#b45309',
              color: '#fef3c7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 900,
              fontSize: '14px',
              border: '1px solid #fde68a',
            }}
          >
            {currentWindInfo.kanji}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '11px', color: '#94a3b8', lineHeight: 1 }}>Round</span>
            <span style={{ fontSize: '13px', fontWeight: 800, color: '#f3f4f6' }}>
              {currentWindInfo.label}
            </span>
          </div>
        </div>

        {/* Turn Status & Timer */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ textAlign: 'right' }}>
            <span style={{ fontSize: '10px', color: '#94a3b8', display: 'block', lineHeight: 1 }}>
              Turn
            </span>
            <span
              style={{
                fontSize: '13px',
                fontWeight: 800,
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
                width: 38,
                height: 38,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="38" height="38" style={{ transform: 'rotate(-90deg)' }}>
                <circle
                  cx="19"
                  cy="19"
                  r={timerRadius}
                  stroke="rgba(255, 255, 255, 0.1)"
                  strokeWidth="3"
                  fill="transparent"
                />
                <circle
                  cx="19"
                  cy="19"
                  r={timerRadius}
                  stroke={currentSecs <= 3 ? '#ef4444' : '#10b981'}
                  strokeWidth="3"
                  fill="transparent"
                  strokeDasharray={timerCircumference}
                  strokeDashoffset={timerOffset}
                  strokeLinecap="round"
                />
              </svg>
              <span
                style={{
                  position: 'absolute',
                  fontSize: '12px',
                  fontWeight: 800,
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
          <span style={{ fontSize: '16px' }}>🧱</span>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '10px', color: '#94a3b8', lineHeight: 1 }}>Wall: Remaining</span>
            <span style={{ fontSize: '14px', fontWeight: 800, color: '#f3f4f6' }}>{wallCount}</span>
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
              fontSize: '13px',
              fontStyle: 'italic',
            }}
          >
            No discards yet
          </div>
        ) : (
          flattenedDiscards.map((tile, idx) => {
            const isLatest =
              (lastDiscard ? lastDiscard.id === tile.id : false) ||
              idx === flattenedDiscards.length - 1;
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
