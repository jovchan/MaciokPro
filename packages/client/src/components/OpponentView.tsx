import React, { useState, useEffect } from 'react';
import { PublicPlayerState, Wind, Meld, Tile } from '@mahcok/shared';
import { TileView } from './TileView.js';
import { UserIcon, BotIcon, TrophyIcon, CloseIcon } from './icons.js';

export function getMeldRepresentativeTile(meld: Meld): Tile {
  if (meld.type === 'chow' && meld.tiles.length > 0) {
    return [...meld.tiles].sort((a, b) => Number(a.value) - Number(b.value))[0];
  }
  return meld.tiles[0];
}

export interface OpponentViewProps {
  opponent: PublicPlayerState;
  position: 'left' | 'top' | 'right' | 'bottom';
  isCurrentTurn?: boolean;
  isDealer?: boolean;
  seatWind?: Wind;
  className?: string;
  openHand?: Tile[];
}

export const OpponentView: React.FC<OpponentViewProps> = ({
  opponent,
  position,
  isCurrentTurn = false,
  isDealer = false,
  seatWind,
  className = '',
  openHand,
}) => {
  const { nickname, isBot, tileCount, melds = [], winCount = 0, isConnected = true } = opponent;
  const [previewMeld, setPreviewMeld] = useState<Meld | null>(null);

  useEffect(() => {
    if (!previewMeld) return;
    const timer = setTimeout(() => {
      setPreviewMeld(null);
    }, 3000);
    return () => clearTimeout(timer);
  }, [previewMeld]);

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
        gap: '8px',
        padding: '6px 10px',
        backgroundColor: isCurrentTurn ? 'rgba(16, 185, 129, 0.1)' : 'rgba(15, 26, 20, 0.75)',
        border: isCurrentTurn ? '1.5px solid #10b981' : '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '10px',
        boxShadow: '0 2px 6px rgba(0, 0, 0, 0.25)',
        transition: 'border-color 0.15s ease, background-color 0.15s ease',
        maxWidth: isVertical ? '160px' : '420px',
        position: 'relative',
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
            width: 32,
            height: 32,
            borderRadius: '6px',
            backgroundColor: isBot ? 'rgba(255, 255, 255, 0.06)' : 'rgba(59, 130, 246, 0.15)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: isBot ? '#94a3b8' : '#60a5fa',
            flexShrink: 0,
          }}
        >
          {isBot ? <BotIcon size={16} /> : <UserIcon size={16} />}
          {isDealer && (
            <span
              style={{
                position: 'absolute',
                bottom: -2,
                right: -4,
                backgroundColor: '#b45309',
                color: '#fff',
                fontSize: '9px',
                fontWeight: 600,
                padding: '1px 3px',
                borderRadius: '3px',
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
              fontSize: '11px',
              fontWeight: 600,
              color: '#f8fafc',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              maxWidth: '85px',
            }}
            title={nickname}
          >
            {nickname}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '3px',
              justifyContent: isVertical ? 'flex-start' : 'center',
            }}
          >
            <TrophyIcon size={10} color="#f59e0b" />
            <span style={{ fontSize: '10px', color: '#fbbf24', fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>
              {winCount} {winCount === 1 ? 'Win' : 'Wins'}
            </span>
          </div>

          {isCurrentTurn && (
            <span
              style={{
                fontSize: '9px',
                fontWeight: 600,
                color: '#34d399',
                textTransform: 'uppercase',
                display: 'block',
                letterSpacing: '0.04em',
              }}
            >
              • Turn
            </span>
          )}

          {!isConnected && (
            <span style={{ fontSize: '9px', color: '#ef4444', fontWeight: 500, display: 'block' }}>
              Disconnected
            </span>
          )}
        </div>
      </div>

      {/* Opponent Concealed Hand Representation OR Open Hand in Spectator God-Eye Mode */}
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
          {openHand ? openHand.length : tileCount} Tiles
        </span>
        {openHand && openHand.length > 0 ? (
          isVertical ? (
            <div
              className={`opponent-open-hand opponent-open-col opponent-open-col-${position}`}
              data-testid={`open-hand-${opponent.seat}`}
            >
              {openHand.map((tile) => (
                <TileView
                  key={tile.id}
                  tile={tile}
                  size="sm"
                  asDiv={true}
                  className={`opponent-open-tile opponent-open-tile-${position}`}
                />
              ))}
            </div>
          ) : (
            <div
              className={`opponent-open-hand opponent-open-grid-2row opponent-open-grid-${position}`}
              data-testid={`open-hand-${opponent.seat}`}
            >
              {openHand.map((tile) => (
                <TileView
                  key={tile.id}
                  tile={tile}
                  size="sm"
                  asDiv={true}
                  className={`opponent-open-tile opponent-open-tile-${position}`}
                />
              ))}
            </div>
          )
        ) : (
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
        )}
      </div>

      {/* Exposed Melds */}
      {melds.length > 0 && (
        <>
          {/* Desktop Layout */}
          <div
            className={`opponent-melds-container desktop-melds opponent-melds-${position}`}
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

          {/* Mobile Compact Melds */}
          <div
            className={`opponent-melds-container mobile-compact-melds opponent-melds-${position}`}
          >
            {melds.map((meld, meldIdx) => (
              <button
                key={meldIdx}
                type="button"
                className="compact-meld-badge"
                role="button"
                aria-label={`Preview ${meld.type} meld`}
                onClick={(e) => {
                  e.stopPropagation();
                  setPreviewMeld(meld);
                }}
              >
                <TileView
                  tile={getMeldRepresentativeTile(meld)}
                  size="sm"
                  asDiv={true}
                  className="micro-tile"
                />
                <span className="compact-meld-label">{meld.type}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {/* Popover Preview for Compact Melds */}
      {previewMeld && (
        <div
          className="meld-preview-popover"
          role="dialog"
          aria-label="Meld Preview"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="meld-preview-header">
            <span className="meld-preview-title">{previewMeld.type.toUpperCase()}</span>
            <button
              type="button"
              className="meld-preview-close"
              aria-label="Close"
              onClick={() => setPreviewMeld(null)}
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <CloseIcon size={13} />
            </button>
          </div>
          <div className="meld-preview-tiles">
            {previewMeld.tiles.map((t) => (
              <TileView key={t.id} tile={t} size="sm" asDiv={true} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
