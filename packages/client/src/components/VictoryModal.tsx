import React from 'react';
import { RoundResult, Tile } from '@mahcok/shared';
import { TileView } from './TileView.js';

export interface VictoryModalProps {
  isOpen: boolean;
  roundResult: RoundResult | null;
  onNextRound: () => void;
  playerNames?: Record<number, string>;
  winStats?: Record<number, number>;
  winningHand?: Tile[];
  className?: string;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  isOpen,
  roundResult,
  onNextRound,
  playerNames = {},
  winStats = {},
  winningHand = [],
  className = '',
}) => {
  if (!isOpen || !roundResult) {
    return null;
  }

  const { isDraw, winnerSeat, discarderSeat, winningTile, isTsumo, taiBreakdown } = roundResult;
  const winnerName =
    winnerSeat !== undefined
      ? playerNames[winnerSeat] || `Pemain ${winnerSeat + 1}`
      : 'Pemain';

  const discarderName =
    discarderSeat !== undefined
      ? playerNames[discarderSeat] || `Pemain ${discarderSeat + 1}`
      : undefined;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Hasil Ronde"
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
          backgroundColor: '#0f172a',
          border: '2px solid #eab308',
          borderRadius: '16px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7), 0 0 30px rgba(234, 179, 8, 0.3)',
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
              <span style={{ fontSize: '36px' }}>⚖️</span>
              <h2
                style={{
                  fontSize: '22px',
                  fontWeight: 900,
                  color: '#facc15',
                  margin: '4px 0 0 0',
                }}
              >
                Ronde Berakhir Seri (Huang Zhuang)
              </h2>
              <p style={{ fontSize: '13px', color: '#94a3b8', margin: '4px 0 0 0' }}>
                Batu di tembok telah habis tanpa ada pemain yang mencapai Hu.
              </p>
            </div>
          ) : (
            <div>
              <span style={{ fontSize: '36px' }}>🀄</span>
              <h2
                style={{
                  fontSize: '26px',
                  fontWeight: 900,
                  color: '#ef4444',
                  margin: '4px 0 0 0',
                  textShadow: '0 2px 10px rgba(239, 68, 68, 0.5)',
                }}
              >
                {winnerName} HU!
              </h2>
              <p style={{ fontSize: '14px', color: '#cbd5e1', margin: '4px 0 0 0' }}>
                {isTsumo
                  ? 'Menang Tsumo (Ambil Sendiri)'
                  : discarderName
                  ? `Tembak Discard dari ${discarderName}`
                  : 'Menang Tembak Discard'}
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
              Susunan Batu Menang:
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
                Rincian Poin Tai (Fa)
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
              Statistik Sesi (Total Kemenangan)
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              {Object.entries(winStats).map(([seatStr, wins]) => {
                const s = Number(seatStr);
                const name = playerNames[s] || `Pemain ${s + 1}`;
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
                    <span style={{ fontSize: '12px', fontWeight: 800, color: '#fbbf24' }}>
                      {wins} 🏆
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Action Button */}
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '8px' }}>
          <button
            type="button"
            onClick={onNextRound}
            style={{
              padding: '12px 32px',
              borderRadius: '10px',
              backgroundColor: '#16a34a',
              color: '#ffffff',
              fontSize: '16px',
              fontWeight: 800,
              border: 'none',
              boxShadow: '0 4px 14px rgba(22, 163, 74, 0.4)',
              cursor: 'pointer',
              letterSpacing: '0.05em',
            }}
          >
            Ronde Berikutnya ➡️
          </button>
        </div>
      </div>
    </div>
  );
};
