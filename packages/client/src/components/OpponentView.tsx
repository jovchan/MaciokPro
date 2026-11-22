import React from 'react';
import { PublicPlayerState, Wind } from '@mahcok/shared';
import { TileView } from './TileView.js';

export interface OpponentViewProps {
  opponent: PublicPlayerState;
  position: 'left' | 'top' | 'right';
  isCurrentTurn?: boolean;
  isDealer?: boolean;
  seatWind?: Wind;
  className?: string;
}

export const OpponentView: React.FC<OpponentViewProps> = ({
  opponent,
  position,
  isCurrentTurn = false,
  isDealer = false,
  seatWind,
  className = '',
}) => {
  const { nickname, isBot, tileCount, melds = [], winCount = 0, isConnected = true } = opponent;

  // Render a visual stack/row of face-down tiles
  // Show up to 14 mini face-down tiles
  const faceDownTiles = Array.from({ length: Math.min(tileCount, 14) });

  const isVertical = position === 'left' || position === 'right';

  return (
    <div
      role="region"
      aria-label={`Opponent ${nickname}`}
      className={`opponent-view opponent-${position} ${className}`}
      style={{
        display: 'flex',
        flexDirection: isVertical ? 'column' : 'row',
        alignItems: 'center',
        gap: '10px',
        padding: '8px 12px',
        backgroundColor: isCurrentTurn ? 'rgba(16, 185, 129, 0.18)' : 'rgba(15, 23, 42, 0.65)',
        border: isCurrentTurn ? '2px solid #10b981' : '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '12px',
        boxShadow: isCurrentTurn
          ? '0 0 16px rgba(16, 185, 129, 0.4)'
          : '0 4px 6px -1px rgba(0, 0, 0, 0.2)',
        transition: 'all 0.2s ease-in-out',
        maxWidth: isVertical ? '160px' : '420px',
      }}
    >
      {/* Player Header Info: Avatar, Nickname, Win Count */}
      <div
        style={{
          display: 'flex',
          flexDirection: isVertical ? 'row' : 'column',
          alignItems: 'center',
          gap: '6px',
        }}
      >
        {/* Avatar */}
        <div
          className="opponent-avatar"
          style={{
            position: 'relative',
            width: 36,
            height: 36,
            borderRadius: '50%',
            backgroundColor: isBot ? '#1e293b' : '#312e81',
            border: '2px solid rgba(255, 255, 255, 0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '18px',
            flexShrink: 0,
          }}
        >
          {isBot ? '🤖' : '👤'}
          {isDealer && (
            <span
              style={{
                position: 'absolute',
                bottom: -2,
                right: -4,
                backgroundColor: '#b45309',
                color: '#fff',
                fontSize: '9px',
                fontWeight: 900,
                padding: '1px 3px',
                borderRadius: '4px',
                lineHeight: 1,
              }}
            >
              D
            </span>
          )}
        </div>

        {/* Name and Badges */}
        <div style={{ textAlign: isVertical ? 'left' : 'center', minWidth: 40 }}>
          <div
            className="opponent-name"
            style={{
              fontSize: '12px',
              fontWeight: 700,
              color: '#f8fafc',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              maxWidth: '90px',
            }}
            title={nickname}
          >
            {nickname}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              justifyContent: isVertical ? 'flex-start' : 'center',
            }}
          >
            <span style={{ fontSize: '10px', color: '#fbbf24', fontWeight: 600 }}>
              🏆 {winCount} {winCount === 1 ? 'Win' : 'Wins'}
            </span>
          </div>

          {isCurrentTurn && (
            <span
              style={{
                fontSize: '9px',
                fontWeight: 800,
                color: '#34d399',
                textTransform: 'uppercase',
                display: 'block',
                letterSpacing: '0.05em',
              }}
            >
              • Turn
            </span>
          )}

          {!isConnected && (
            <span style={{ fontSize: '9px', color: '#ef4444', fontWeight: 600, display: 'block' }}>
              Disconnected
            </span>
          )}
        </div>
      </div>

      {/* Opponent Concealed Hand Representation */}
      <div
        className="opponent-tiles-wrapper"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: isVertical ? 'center' : 'flex-start',
          gap: '4px',
        }}
      >
        <span
          className="opponent-tiles-count"
          style={{ fontSize: '10px', color: '#94a3b8', fontWeight: 600, whiteSpace: 'nowrap' }}
        >
          {tileCount} Tiles
        </span>
        <div
          className="opponent-facedown-strip"
          style={{
            display: 'flex',
            flexDirection: isVertical ? 'column' : 'row',
            alignItems: 'center',
            gap: '1px',
            maxHeight: isVertical ? '140px' : 'none',
            overflow: 'hidden',
          }}
        >
          {faceDownTiles.map((_, i) => (
            <div
              key={i}
              className="mahjong-tile tile-facedown"
              style={{
                width: isVertical ? 22 : 14,
                height: isVertical ? 14 : 22,
                borderRadius: '2px',
                boxShadow: '0 1px 2px rgba(0,0,0,0.3)',
              }}
            />
          ))}
        </div>
      </div>

      {/* Exposed Melds */}
      {melds.length > 0 && (
        <div
          className={`opponent-melds-container opponent-melds-${position}`}
          style={{
            display: 'flex',
            flexDirection: isVertical ? 'column' : 'row',
            gap: '6px',
            alignItems: 'center',
          }}
        >
          {melds.map((meld, meldIdx) => (
            <div
              key={meldIdx}
              className={`opponent-meld-item opponent-meld-${position}`}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                backgroundColor: 'rgba(0,0,0,0.25)',
                padding: '2px',
                borderRadius: '4px',
              }}
            >
              <span
                style={{
                  fontSize: '8px',
                  fontWeight: 800,
                  color: '#94a3b8',
                  textTransform: 'uppercase',
                }}
              >
                {meld.type}
              </span>
              <div
                className={`opponent-meld-tiles opponent-meld-tiles-${position}`}
                style={{
                  display: 'flex',
                  flexDirection: isVertical ? 'column' : 'row',
                  gap: isVertical ? '3px' : '1px',
                  alignItems: 'center',
                }}
              >
                {meld.tiles.map((t) => (
                  <TileView
                    key={t.id}
                    tile={t}
                    size="sm"
                    asDiv={true}
                    className={`opponent-meld-tile opponent-meld-tile-${position}`}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
