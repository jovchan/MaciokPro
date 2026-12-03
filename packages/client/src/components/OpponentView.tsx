import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { PublicPlayerState, Wind, Meld, Tile, sortTiles } from '@mahcok/shared';
import { TileView } from './TileView.js';
import { UserIcon, BotIcon, TrophyIcon, CloseIcon, EyeIcon } from './icons.js';
import { Language, t } from '../i18n/translations.js';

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
  isNudged?: boolean;
  seatWind?: Wind;
  className?: string;
  openHand?: Tile[];
  cheatPeekMode?: boolean;
  allowPeekPopup?: boolean;
  language?: Language;
}

export const OpponentView: React.FC<OpponentViewProps> = ({
  opponent,
  position,
  isCurrentTurn = false,
  isDealer = false,
  isNudged = false,
  seatWind,
  className = '',
  openHand,
  cheatPeekMode = false,
  allowPeekPopup = false,
  language = 'en',
}) => {
  const { nickname, isBot, tileCount, melds = [], winCount = 0, isConnected = true } = opponent;
  const [previewMeld, setPreviewMeld] = useState<Meld | null>(null);
  const [showHandPopover, setShowHandPopover] = useState<boolean>(false);
  const [popoverResetKey, setPopoverResetKey] = useState<number>(0);

  const hasOpenHand = Boolean(openHand && openHand.length > 0);
  const showInlineOpenHand = hasOpenHand && !cheatPeekMode;
  const canOpenPeekPopover = hasOpenHand && (cheatPeekMode || allowPeekPopup);

  const sortedOpenHand = useMemo(
    () => (openHand && openHand.length > 0 ? sortTiles(openHand) : []),
    [openHand]
  );

  useEffect(() => {
    if (!previewMeld) return;
    const timer = setTimeout(() => {
      setPreviewMeld(null);
    }, 3000);
    return () => clearTimeout(timer);
  }, [previewMeld]);

  useEffect(() => {
    if (!canOpenPeekPopover) {
      setShowHandPopover(false);
    }
  }, [canOpenPeekPopover]);

  useEffect(() => {
    if (!showHandPopover) return;
    const timer = setTimeout(() => {
      setShowHandPopover(false);
    }, 5000);
    return () => clearTimeout(timer);
  }, [showHandPopover, popoverResetKey]);

  useEffect(() => {
    if (!showHandPopover) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowHandPopover(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showHandPopover]);

  const handleOpenHandPopover = useCallback(() => {
    if (!canOpenPeekPopover) return;
    setPreviewMeld(null);
    setShowHandPopover(true);
    setPopoverResetKey((prev) => prev + 1);
  }, [canOpenPeekPopover]);

  // Render a visual stack/row of face-down tiles
  // Show up to 14 mini face-down tiles
  const faceDownTiles = Array.from({ length: Math.min(tileCount, 14) });

  const isVertical = position === 'left' || position === 'right';

  return (
    <div
      role="region"
      aria-label={`Opponent ${nickname}`}
      data-nudged={isNudged ? 'true' : undefined}
      className={`opponent-view opponent-${position} ${canOpenPeekPopover ? 'opponent-cheat-peekable' : ''} ${className}`.trim()}
      onClick={canOpenPeekPopover ? handleOpenHandPopover : undefined}
      tabIndex={canOpenPeekPopover ? 0 : undefined}
      title={canOpenPeekPopover ? t(language, 'cheat.peekTapHint') : undefined}
      onKeyDown={
        canOpenPeekPopover
          ? (e) => {
              if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                handleOpenHandPopover();
              }
            }
          : undefined
      }
      style={{
        display: 'flex',
        flexDirection: isVertical ? 'column' : 'row',
        alignItems: 'center',
        gap: '8px',
        padding: '6px 10px',
        backgroundColor: isCurrentTurn ? 'rgba(16, 185, 129, 0.1)' : 'rgba(15, 26, 20, 0.75)',
        border: isNudged
          ? '2px solid #f59e0b'
          : isCurrentTurn
            ? '1.5px solid #10b981'
            : canOpenPeekPopover
              ? '1px solid rgba(245, 158, 11, 0.35)'
              : '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '10px',
        boxShadow: isNudged
          ? '0 0 0 2px rgba(245, 158, 11, 0.35), 0 4px 12px rgba(0, 0, 0, 0.35)'
          : '0 2px 6px rgba(0, 0, 0, 0.25)',
        transition: 'border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease',
        maxWidth: isVertical ? '160px' : '420px',
        position: 'relative',
        cursor: canOpenPeekPopover ? 'pointer' : undefined,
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
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: isVertical ? 'center' : 'flex-start',
            gap: '4px',
            flexWrap: 'wrap',
          }}
        >
          <span
            className="opponent-tiles-count"
            style={{ fontSize: '10px', color: '#94a3b8', fontWeight: 600, whiteSpace: 'nowrap' }}
          >
            {openHand ? openHand.length : tileCount} Tiles
          </span>
          {canOpenPeekPopover && (
            <button
              type="button"
              className="cheat-peek-badge"
              data-testid={`cheat-peek-badge-${opponent.seat}`}
              aria-label={t(language, 'cheat.peekTapHint')}
              title={t(language, 'cheat.peekTapHint')}
              onClick={(e) => {
                e.stopPropagation();
                handleOpenHandPopover();
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '2px 5px',
                borderRadius: '999px',
                backgroundColor: 'rgba(217, 119, 6, 0.2)',
                border: '1px solid rgba(245, 158, 11, 0.45)',
                color: '#fbbf24',
                cursor: 'pointer',
                lineHeight: 1,
              }}
            >
              <EyeIcon size={12} />
            </button>
          )}
        </div>
        {showInlineOpenHand && openHand ? (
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
                  setShowHandPopover(false);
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

      {/* 13-Tile Cheat Hand Peek Popover */}
      {showHandPopover && hasOpenHand && openHand && (
        <div
          className="cheat-hand-popover-backdrop animate-fade-in"
          onClick={(e) => {
            e.stopPropagation();
            setShowHandPopover(false);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.58)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 115,
            padding: '12px',
          }}
        >
          <div
            data-testid="cheat-hand-popover"
            role="dialog"
            aria-modal="true"
            aria-label={t(language, 'cheat.peekHandTitle', { name: nickname })}
            className="cheat-hand-popover-card"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '380px',
              backgroundColor: '#112018',
              border: '1px solid rgba(245, 158, 11, 0.35)',
              borderRadius: '12px',
              boxShadow: '0 18px 36px rgba(0, 0, 0, 0.55)',
              padding: '14px 16px',
              color: '#f8fafc',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                paddingBottom: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                <span style={{ display: 'inline-flex', color: '#f59e0b', flexShrink: 0 }}>
                  <EyeIcon size={15} />
                </span>
                <span
                  style={{
                    fontSize: '14px',
                    fontWeight: 600,
                    color: '#f8fafc',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {t(language, 'cheat.peekHandTitle', { name: nickname })}
                </span>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 500,
                    color: '#fbbf24',
                    backgroundColor: 'rgba(217, 119, 6, 0.16)',
                    border: '1px solid rgba(245, 158, 11, 0.3)',
                    borderRadius: '999px',
                    padding: '2px 7px',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  {t(language, 'cheat.peekTileCount', { count: openHand.length })}
                </span>
              </div>
              <button
                type="button"
                aria-label={t(language, 'common.close')}
                onClick={(e) => {
                  e.stopPropagation();
                  setShowHandPopover(false);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '28px',
                  height: '28px',
                  borderRadius: '6px',
                  backgroundColor: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: '#cbd5e1',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <CloseIcon size={16} />
              </button>
            </div>

            <div
              className="cheat-hand-popover-tiles"
              data-testid="cheat-hand-popover-tiles"
            >
              {sortedOpenHand.map((tile) => (
                <TileView
                  key={tile.id}
                  tile={tile}
                  size="sm"
                  asDiv={true}
                  className="cheat-popover-tile"
                />
              ))}
            </div>

            {melds.length > 0 && (
              <div
                data-testid="cheat-hand-popover-melds"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                  paddingTop: '8px',
                }}
              >
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 500,
                    color: '#94a3b8',
                  }}
                >
                  {t(language, 'victory.exposedMelds')}
                </span>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '6px',
                    alignItems: 'center',
                  }}
                >
                  {melds.map((meld, meldIdx) => (
                    <div
                      key={meldIdx}
                      style={{
                        display: 'inline-flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '2px',
                        padding: '3px 5px',
                        borderRadius: '6px',
                        backgroundColor: 'rgba(0, 0, 0, 0.28)',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '9px',
                          fontWeight: 600,
                          color: '#94a3b8',
                          textTransform: 'uppercase',
                          letterSpacing: '0.03em',
                        }}
                      >
                        {meld.type}
                      </span>
                      <div style={{ display: 'flex', gap: '2px', alignItems: 'center' }}>
                        {meld.tiles.map((tile) => (
                          <TileView
                            key={tile.id}
                            tile={tile}
                            size="sm"
                            asDiv={true}
                            className="cheat-popover-meld-tile"
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
