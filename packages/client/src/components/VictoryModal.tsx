import React from 'react';
import { RoundResult, Tile } from '@mahcok/shared';
import { TileView } from './TileView.js';
import { TrophyIcon, ScaleIcon, ArrowRightIcon, LogOutIcon } from './icons.js';
import { Language, t } from '../i18n/translations.js';

export interface VictoryModalProps {
  isOpen: boolean;
  roundResult: RoundResult | null;
  onNextRound: () => void;
  onExit?: () => void;
  playerNames?: Record<number, string>;
  winStats?: Record<number, number>;
  winningHand?: Tile[];
  language?: Language;
  className?: string;
  canNextRound?: boolean;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  isOpen,
  roundResult,
  onNextRound,
  onExit,
  playerNames = {},
  winStats = {},
  winningHand = [],
  language = 'en',
  className = '',
  canNextRound = true,
}) => {
  if (!isOpen || !roundResult) {
    return null;
  }

  const { isDraw, winnerSeat, discarderSeat, winningTile, isTsumo, taiBreakdown } = roundResult;
  const winnerName =
    roundResult.winnerNickname ||
    (winnerSeat !== undefined
      ? playerNames[winnerSeat] || t(language, 'common.playerNum', { num: winnerSeat + 1 })
      : t(language, 'common.player'));

  const discarderName =
    discarderSeat !== undefined
      ? playerNames[discarderSeat] || t(language, 'common.playerNum', { num: discarderSeat + 1 })
      : undefined;

  const resolvedWinningHand =
    roundResult.winningHand && roundResult.winningHand.length > 0
      ? roundResult.winningHand
      : winningHand;

  const resolvedWinningMelds = roundResult.winningMelds ?? [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(language, 'victory.dialogLabel')}
      className={`victory-modal-overlay fixed inset-0 z-50 flex items-center justify-center animate-fade-in ${className}`}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
        padding: '16px',
      }}
    >
      <div
        className="victory-modal-content"
        style={{
          width: '100%',
          maxWidth: '520px',
          background: 'linear-gradient(135deg, #14261c 0%, #0c1812 100%)',
          border: '1px solid rgba(255, 255, 255, 0.16)',
          borderRadius: '16px',
          boxShadow: '0 25px 60px -10px rgba(0, 0, 0, 0.8), inset 0 1px 0 rgba(255, 255, 255, 0.15)',
          padding: '28px',
          color: '#f8fafc',
          maxHeight: '90vh',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
        }}
      >
        {/* Banner Announcement */}
        <div style={{ textAlign: 'center' }}>
          {isDraw ? (
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 56, height: 56, borderRadius: '14px', background: 'linear-gradient(135deg, rgba(217, 119, 6, 0.25) 0%, rgba(217, 119, 6, 0.08) 100%)', border: '1px solid rgba(245, 158, 11, 0.4)', boxShadow: '0 4px 16px rgba(217, 119, 6, 0.25)', marginBottom: '10px' }}>
                <ScaleIcon size={28} color="#fbbf24" strokeWidth={1.5} />
              </div>
              <h2
                style={{
                  fontSize: '22px',
                  fontWeight: 600,
                  color: '#fbbf24',
                  margin: '4px 0 0 0',
                  letterSpacing: '0.02em',
                }}
              >
                {t(language, 'victory.drawTitle')}
              </h2>
              <p style={{ fontSize: '13px', color: '#94a3b8', margin: '6px 0 0 0' }}>
                {t(language, 'victory.drawDesc')}
              </p>
            </div>
          ) : (
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 56, height: 56, borderRadius: '14px', background: 'linear-gradient(135deg, rgba(217, 119, 6, 0.3) 0%, rgba(220, 38, 38, 0.2) 100%)', border: '1px solid rgba(245, 158, 11, 0.5)', boxShadow: '0 6px 20px rgba(217, 119, 6, 0.35)', marginBottom: '10px' }}>
                <TrophyIcon size={30} color="#fbbf24" strokeWidth={1.5} />
              </div>
              <h2
                style={{
                  fontSize: '26px',
                  fontWeight: 600,
                  color: '#fca5a5',
                  textShadow: '0 2px 12px rgba(220, 38, 38, 0.4)',
                  margin: '4px 0 0 0',
                  letterSpacing: '0.04em',
                }}
              >
                {t(language, 'victory.winnerTitle', { winner: winnerName })}
              </h2>
              <p style={{ fontSize: '14px', color: '#e2e8f0', fontWeight: 500, margin: '6px 0 0 0' }}>
                {isTsumo
                  ? t(language, 'victory.winTsumo')
                  : discarderName
                  ? t(language, 'victory.winDiscardOff', { player: discarderName })
                  : t(language, 'victory.winDiscard')}
              </p>
            </div>
          )}
        </div>

        {/* Revealed Winning Hand & Exposed Melds */}
        {!isDraw && (resolvedWinningHand.length > 0 || resolvedWinningMelds.length > 0) && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '10px',
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              padding: '12px',
              borderRadius: '10px',
            }}
          >
            {resolvedWinningMelds.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '6px',
                  width: '100%',
                }}
              >
                <span style={{ fontSize: '11px', fontWeight: 600, color: '#94a3b8' }}>
                  {t(language, 'victory.exposedMelds')}
                </span>
                <div
                  data-testid="victory-winning-melds"
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    gap: '8px',
                  }}
                >
                  {resolvedWinningMelds.map((meld, meldIdx) => (
                    <div
                      key={`meld-${meldIdx}-${meld.type}`}
                      style={{
                        display: 'inline-flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '5px 7px',
                        borderRadius: '7px',
                        backgroundColor: 'rgba(0, 0, 0, 0.28)',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 600,
                          color: '#cbd5e1',
                          textTransform: 'uppercase',
                          letterSpacing: '0.04em',
                        }}
                      >
                        {meld.type}
                      </span>
                      <div style={{ display: 'flex', gap: '2px' }}>
                        {meld.tiles.map((tile, tIdx) => (
                          <TileView
                            key={`${tile.id}-${tIdx}`}
                            tile={tile}
                            size="sm"
                            asDiv={true}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {resolvedWinningHand.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '6px',
                  width: '100%',
                }}
              >
                <span style={{ fontSize: '12px', fontWeight: 600, color: '#94a3b8' }}>
                  {t(language, 'victory.winningTiles')}
                </span>
                <div
                  data-testid="victory-winning-hand"
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    gap: '3px',
                  }}
                >
                  {resolvedWinningHand.map((tile, i) => (
                    <TileView
                      key={`${tile.id}-${i}`}
                      tile={tile}
                      size="sm"
                      asDiv={true}
                      isLastDiscard={winningTile?.id === tile.id}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tai Breakdown Table */}
        {!isDraw && taiBreakdown && (
          <div
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.03)',
              borderRadius: '8px',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                backgroundColor: 'rgba(234, 179, 8, 0.15)',
                padding: '8px 12px',
                borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span style={{ fontSize: '13px', fontWeight: 600, color: '#fef08a' }}>
                {t(language, 'victory.taiTitle')}
              </span>
              <span style={{ fontSize: '14px', fontWeight: 600, color: '#facc15' }}>
                {t(language, 'victory.taiTotal', { total: taiBreakdown.totalTai })}
              </span>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <tbody>
                {taiBreakdown.items.map((item, idx) => (
                  <tr
                    key={idx}
                    style={{
                      borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                      backgroundColor: idx % 2 === 0 ? 'transparent' : 'rgba(255, 255, 255, 0.02)',
                    }}
                  >
                    <td style={{ padding: '8px 12px', color: '#e2e8f0' }}>{item.name}</td>
                    <td
                      style={{
                        padding: '8px 12px',
                        textAlign: 'right',
                        fontWeight: 600,
                        color: '#facc15',
                      }}
                    >
                      {t(language, 'victory.taiItem', { tai: item.tai })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Session Win Counter Table */}
        {Object.keys(winStats).length > 0 && (
          <div
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.03)',
              borderRadius: '8px',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              padding: '10px 12px',
            }}
          >
            <span
              style={{
                fontSize: '12px',
                fontWeight: 600,
                color: '#94a3b8',
                display: 'block',
                marginBottom: '6px',
              }}
            >
              {t(language, 'victory.sessionStats')}
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              {Object.entries(winStats).map(([seatStr, wins]) => {
                const s = Number(seatStr);
                const name = playerNames[s] || t(language, 'common.playerNum', { num: s + 1 });
                return (
                  <div
                    key={s}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      backgroundColor: 'rgba(0, 0, 0, 0.25)',
                      padding: '4px 8px',
                      borderRadius: '4px',
                    }}
                  >
                    <span style={{ fontSize: '12px', color: '#cbd5e1' }}>{name}</span>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: '#fbbf24', display: 'inline-flex', alignItems: 'center', gap: '4px', fontVariantNumeric: 'tabular-nums' }}>
                      {wins} <TrophyIcon size={12} color="#f59e0b" />
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Action Buttons: Next Round or Exit */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: '12px',
            marginTop: '8px',
          }}
        >
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '10px 22px',
                borderRadius: '8px',
                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                color: '#f87171',
                fontSize: '14px',
                fontWeight: 500,
                border: '1px solid rgba(239, 68, 68, 0.35)',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#dc2626';
                e.currentTarget.style.color = '#ffffff';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.12)';
                e.currentTarget.style.color = '#f87171';
              }}
            >
              <LogOutIcon size={15} />
              <span>{t(language, 'victory.exit')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={canNextRound ? onNextRound : undefined}
            disabled={!canNextRound}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '11px 28px',
              borderRadius: '10px',
              background: canNextRound ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)' : '#334155',
              color: canNextRound ? '#ffffff' : '#94a3b8',
              fontSize: '14px',
              fontWeight: 600,
              border: canNextRound ? '1px solid rgba(255, 255, 255, 0.2)' : 'none',
              boxShadow: canNextRound ? '0 4px 14px rgba(22, 163, 74, 0.45)' : 'none',
              cursor: canNextRound ? 'pointer' : 'not-allowed',
              transition: 'all 0.15s ease',
              opacity: canNextRound ? 1 : 0.7,
            }}
            onMouseEnter={(e) => {
              if (canNextRound) {
                e.currentTarget.style.transform = 'translateY(-1px)';
                e.currentTarget.style.boxShadow = '0 6px 18px rgba(22, 163, 74, 0.55)';
              }
            }}
            onMouseLeave={(e) => {
              if (canNextRound) {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 4px 14px rgba(22, 163, 74, 0.45)';
              }
            }}
          >
            <span>{t(language, canNextRound ? 'victory.nextRound' : 'victory.waitingHost')}</span>
            {canNextRound && <ArrowRightIcon size={15} />}
          </button>
        </div>
      </div>
    </div>
  );
};
