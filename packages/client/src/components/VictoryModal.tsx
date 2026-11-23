import React from 'react';
import { RoundResult, Tile } from '@mahcok/shared';
import { TileView } from './TileView.js';
import { TrophyIcon, ScaleIcon, ArrowRightIcon, LogOutIcon } from './icons.js';

export interface VictoryModalProps {
  isOpen: boolean;
  roundResult: RoundResult | null;
  onNextRound: () => void;
  onExit?: () => void;
  playerNames?: Record<number, string>;
  winStats?: Record<number, number>;
  winningHand?: Tile[];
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
  className = '',
  canNextRound = true,
}) => {
  if (!isOpen || !roundResult) {
    return null;
  }

  const { isDraw, winnerSeat, discarderSeat, winningTile, isTsumo, taiBreakdown } = roundResult;
  const winnerName =
    winnerSeat !== undefined
      ? playerNames[winnerSeat] || `Player ${winnerSeat + 1}`
      : 'Player';

  const discarderName =
    discarderSeat !== undefined
      ? playerNames[discarderSeat] || `Player ${discarderSeat + 1}`
      : undefined;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Round Results"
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
          backgroundColor: '#112018',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          borderRadius: '12px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
          padding: '24px',
          color: '#f8fafc',
          maxHeight: '90vh',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        {/* Banner Announcement */}
        <div style={{ textAlign: 'center' }}>
          {isDraw ? (
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 48, height: 48, borderRadius: '12px', backgroundColor: 'rgba(217, 119, 6, 0.12)', border: '1px solid rgba(217, 119, 6, 0.3)', marginBottom: '8px' }}>
                <ScaleIcon size={26} color="#f59e0b" strokeWidth={1.5} />
              </div>
              <h2
                style={{
                  fontSize: '20px',
                  fontWeight: 600,
                  color: '#facc15',
                  margin: '4px 0 0 0',
                }}
              >
                Round Draw (Huang Zhuang)
              </h2>
              <p style={{ fontSize: '13px', color: '#94a3b8', margin: '4px 0 0 0' }}>
                The wall tiles have been exhausted without any player reaching Hu.
              </p>
            </div>
          ) : (
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 48, height: 48, borderRadius: '12px', backgroundColor: 'rgba(217, 119, 6, 0.12)', border: '1px solid rgba(217, 119, 6, 0.3)', marginBottom: '8px' }}>
                <TrophyIcon size={26} color="#f59e0b" strokeWidth={1.5} />
              </div>
              <h2
                style={{
                  fontSize: '22px',
                  fontWeight: 600,
                  color: '#f87171',
                  margin: '4px 0 0 0',
                }}
              >
                {winnerName} HU!
              </h2>
              <p style={{ fontSize: '14px', color: '#cbd5e1', margin: '4px 0 0 0' }}>
                {isTsumo
                  ? 'Self-Draw Win (Tsumo)'
                  : discarderName
                  ? `Discard Win off ${discarderName}`
                  : 'Discard Win'}
              </p>
            </div>
          )}
        </div>

        {/* Revealed Winning Hand Tiles */}
        {!isDraw && winningHand.length > 0 && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              padding: '12px',
              borderRadius: '8px',
            }}
          >
            <span style={{ fontSize: '12px', fontWeight: 700, color: '#94a3b8' }}>
              Winning Tiles:
            </span>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: '3px',
              }}
            >
              {winningHand.map((tile, i) => (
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
              <span style={{ fontSize: '13px', fontWeight: 800, color: '#fef08a' }}>
                Tai (Fa) Points Breakdown
              </span>
              <span style={{ fontSize: '14px', fontWeight: 900, color: '#facc15' }}>
                {taiBreakdown.totalTai} Tai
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
                        fontWeight: 700,
                        color: '#facc15',
                      }}
                    >
                      +{item.tai} Tai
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
                fontWeight: 800,
                color: '#94a3b8',
                display: 'block',
                marginBottom: '6px',
              }}
            >
              Session Stats (Total Wins)
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              {Object.entries(winStats).map(([seatStr, wins]) => {
                const s = Number(seatStr);
                const name = playerNames[s] || `Player ${s + 1}`;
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
              <span>Exit</span>
            </button>
          )}

          <button
            type="button"
            onClick={canNextRound ? onNextRound : undefined}
            disabled={!canNextRound}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '10px 26px',
              borderRadius: '8px',
              backgroundColor: canNextRound ? '#15803d' : '#334155',
              color: canNextRound ? '#ffffff' : '#94a3b8',
              fontSize: '14px',
              fontWeight: 500,
              border: 'none',
              cursor: canNextRound ? 'pointer' : 'not-allowed',
              transition: 'all 0.15s ease',
              opacity: canNextRound ? 1 : 0.7,
            }}
            onMouseEnter={(e) => {
              if (canNextRound) {
                e.currentTarget.style.backgroundColor = '#166534';
              }
            }}
            onMouseLeave={(e) => {
              if (canNextRound) {
                e.currentTarget.style.backgroundColor = '#15803d';
              }
            }}
          >
            <span>{canNextRound ? 'Next Round' : 'Waiting for Host...'}</span>
            {canNextRound && <ArrowRightIcon size={15} />}
          </button>
        </div>
      </div>
    </div>
  );
};
