import React, { useState } from 'react';
import { GameMode, RoomTempo } from '@mahcok/shared';

export interface WaitingRoomPlayer {
  seat: number;
  nickname: string;
  isBot: boolean;
  isHost?: boolean;
}

export interface WaitingRoomState {
  roomId: string;
  mode: GameMode;
  players: WaitingRoomPlayer[];
  isHost: boolean;
  canStart: boolean;
  tempo?: RoomTempo;
}

export interface LobbyViewProps {
  nickname: string;
  onChangeNickname: () => void;
  onStartSingleplayer: (mode: GameMode) => void;
  onCreateRoom: (mode: GameMode, tempo?: RoomTempo) => void;
  onJoinRoom: (roomId: string) => void;
  waitingRoomState?: WaitingRoomState | null;
  onAddBot?: () => void;
  onStartGame?: () => void;
  onLeaveRoom?: () => void;
  errorMessage?: string | null;
  className?: string;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  nickname,
  onChangeNickname,
  onStartSingleplayer,
  onCreateRoom,
  onJoinRoom,
  waitingRoomState = null,
  onAddBot,
  onStartGame,
  onLeaveRoom,
  errorMessage = null,
  className = '',
}) => {
  const [singleplayerModalOpen, setSingleplayerModalOpen] = useState(false);
  const [createRoomModalOpen, setCreateRoomModalOpen] = useState(false);
  const [selectedTempo, setSelectedTempo] = useState<RoomTempo>('casual');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCopyCode = (code: string) => {
    if (navigator.clipboard) {
      navigator.clipboard
        .writeText(code)
        .then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        })
        .catch(() => {});
    }
  };

  const handleJoinSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanCode = roomCodeInput.trim().toUpperCase();
    if (cleanCode) {
      onJoinRoom(cleanCode);
    }
  };

  return (
    <div
      role="region"
      aria-label="Game Lobby"
      className={`lobby-container flex flex-col items-center justify-center p-4 text-white ${className}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        maxHeight: '100%',
        overflowY: 'auto',
        padding: '16px',
        color: '#f8fafc',
        maxWidth: '640px',
        margin: '0 auto',
        width: '100%',
        boxSizing: 'border-box',
      }}
    >
      {/* Top Profile Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          backgroundColor: 'rgba(15, 23, 42, 0.8)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          borderRadius: '12px',
          padding: '10px 16px',
          marginBottom: '20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: '50%',
              backgroundColor: '#3b82f6',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '18px',
            }}
          >
            👤
          </div>
          <div>
            <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block', lineHeight: 1 }}>
              Player
            </span>
            <span style={{ fontSize: '16px', fontWeight: 800, color: '#f8fafc' }}>{nickname}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onChangeNickname}
          style={{
            padding: '6px 12px',
            borderRadius: '6px',
            backgroundColor: '#334155',
            color: '#e2e8f0',
            fontSize: '12px',
            fontWeight: 700,
            border: 'none',
            cursor: 'pointer',
          }}
        >
          ✏️ Change Name
        </button>
      </div>

      {/* Error Message Alert */}
      {errorMessage && (
        <div
          role="alert"
          style={{
            width: '100%',
            padding: '10px 16px',
            borderRadius: '8px',
            backgroundColor: 'rgba(239, 68, 68, 0.2)',
            border: '1px solid #ef4444',
            color: '#fca5a5',
            fontSize: '14px',
            marginBottom: '16px',
            textAlign: 'center',
          }}
        >
          {errorMessage}
        </div>
      )}

      {/* View: Waiting Room OR Main Lobby Menu */}
      {waitingRoomState ? (
        // Waiting Room View
        <div
          className="animate-fade-in"
          style={{
            width: '100%',
            backgroundColor: 'rgba(15, 23, 42, 0.9)',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            borderRadius: '16px',
            padding: '24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '18px',
            boxShadow: '0 10px 25px rgba(0, 0, 0, 0.4)',
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <span style={{ fontSize: '12px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Waiting Room ({waitingRoomState.mode}{waitingRoomState.tempo ? ` • ${waitingRoomState.tempo === 'fast' ? 'Cepat' : 'Santai'}` : ''})
            </span>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                marginTop: '4px',
              }}
            >
              <h2 style={{ fontSize: '28px', fontWeight: 900, color: '#facc15', letterSpacing: '0.1em', margin: 0 }}>
                {waitingRoomState.roomId}
              </h2>
              <button
                type="button"
                onClick={() => handleCopyCode(waitingRoomState.roomId)}
                style={{
                  padding: '6px 10px',
                  borderRadius: '6px',
                  backgroundColor: '#1e293b',
                  color: '#93c5fd',
                  border: '1px solid #3b82f6',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {copied ? '✓ Copied!' : '📋 Copy Code'}
              </button>
            </div>
          </div>

          {/* Seat List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span style={{ fontSize: '13px', fontWeight: 700, color: '#94a3b8' }}>
              Player Seats ({waitingRoomState.players.length} /{' '}
              {waitingRoomState.mode === '3P' ? 3 : 4}):
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              {Array.from({ length: waitingRoomState.mode === '3P' ? 3 : 4 }).map((_, seatIdx) => {
                const player = waitingRoomState.players.find((p) => p.seat === seatIdx);
                return (
                  <div
                    key={seatIdx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      backgroundColor: player ? 'rgba(30, 41, 59, 0.8)' : 'rgba(30, 41, 59, 0.25)',
                      border: player ? '1px solid rgba(255, 255, 255, 0.2)' : '1px dashed rgba(255, 255, 255, 0.1)',
                    }}
                  >
                    <span style={{ fontSize: '18px' }}>
                      {player ? (player.isBot ? '🤖' : '👤') : '🪑'}
                    </span>
                    <div style={{ overflow: 'hidden' }}>
                      <span
                        style={{
                          fontSize: '13px',
                          fontWeight: 700,
                          color: player ? '#f8fafc' : '#64748b',
                          display: 'block',
                          whiteSpace: 'nowrap',
                          textOverflow: 'ellipsis',
                          overflow: 'hidden',
                        }}
                      >
                        {player ? player.nickname : `Seat ${seatIdx + 1} (Empty)`}
                      </span>
                      {player && (
                        <span style={{ fontSize: '10px', color: player.isHost ? '#f59e0b' : '#94a3b8' }}>
                          {player.isHost ? '👑 Host' : player.isBot ? 'AI Bot' : 'Player'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Waiting Room Actions */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
            {waitingRoomState.isHost && (
              <div style={{ display: 'flex', gap: '10px' }}>
                {waitingRoomState.players.length < (waitingRoomState.mode === '3P' ? 3 : 4) && onAddBot && (
                  <button
                    type="button"
                    onClick={onAddBot}
                    style={{
                      flex: 1,
                      padding: '12px',
                      borderRadius: '8px',
                      backgroundColor: '#4338ca',
                      color: '#ffffff',
                      fontSize: '14px',
                      fontWeight: 700,
                      border: 'none',
                      cursor: 'pointer',
                    }}
                  >
                    🤖 + Add AI Bot
                  </button>
                )}
                {onStartGame && (() => {
                  const requiredSeats = waitingRoomState.mode === '3P' ? 3 : 4;
                  const canStartGame = Boolean(
                    waitingRoomState.canStart && waitingRoomState.players.length >= requiredSeats
                  );
                  return (
                    <button
                      type="button"
                      disabled={!canStartGame}
                      onClick={canStartGame ? onStartGame : undefined}
                      className={!canStartGame ? 'opacity-50 cursor-not-allowed' : ''}
                      style={{
                        flex: 1,
                        padding: '12px',
                        borderRadius: '8px',
                        backgroundColor: canStartGame ? '#16a34a' : '#374151',
                        color: canStartGame ? '#ffffff' : '#9ca3af',
                        fontSize: '15px',
                        fontWeight: 800,
                        border: 'none',
                        boxShadow: canStartGame ? '0 4px 12px rgba(22, 163, 74, 0.4)' : 'none',
                        cursor: canStartGame ? 'pointer' : 'not-allowed',
                        opacity: canStartGame ? 1 : 0.5,
                      }}
                    >
                      ▶️ Start Game
                    </button>
                  );
                })()}
              </div>
            )}

            {onLeaveRoom && (
              <button
                type="button"
                onClick={onLeaveRoom}
                style={{
                  padding: '10px',
                  borderRadius: '8px',
                  backgroundColor: '#334155',
                  color: '#cbd5e1',
                  fontSize: '13px',
                  fontWeight: 600,
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                🚪 Leave Room
              </button>
            )}
          </div>
        </div>
      ) : (
        // Main Lobby Menu
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Title Header */}
          <div style={{ textAlign: 'center', marginBottom: '8px' }}>
            <h1
              style={{
                fontSize: '44px',
                fontWeight: 900,
                letterSpacing: '0.08em',
                color: '#facc15',
                textShadow: '0 4px 12px rgba(0,0,0,0.6)',
                margin: '0 0 4px 0',
              }}
            >
              MAHCOK
            </h1>
            <p style={{ fontSize: '14px', color: '#cbd5e1', margin: 0 }}>
              Traditional Indonesian Mahjong
            </p>
          </div>

          {/* Action Cards */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            {/* Singleplayer Button */}
            <button
              type="button"
              onClick={() => setSingleplayerModalOpen(true)}
              style={{
                padding: '16px 20px',
                borderRadius: '12px',
                backgroundColor: '#065f46',
                border: '1px solid #10b981',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(6, 95, 70, 0.4)',
              }}
            >
              <div style={{ textAlign: 'left' }}>
                <span style={{ fontSize: '18px', fontWeight: 800, display: 'block' }}>
                  🎮 Singleplayer
                </span>
                <span style={{ fontSize: '12px', color: '#a7f3d0' }}>
                  Fast offline practice against AI Bots
                </span>
              </div>
              <span style={{ fontSize: '24px' }}>➡️</span>
            </button>

            {/* Create Room Button */}
            <button
              type="button"
              onClick={() => setCreateRoomModalOpen(true)}
              style={{
                padding: '16px 20px',
                borderRadius: '12px',
                backgroundColor: '#1e3a8a',
                border: '1px solid #3b82f6',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(30, 58, 138, 0.4)',
              }}
            >
              <div style={{ textAlign: 'left' }}>
                <span style={{ fontSize: '18px', fontWeight: 800, display: 'block' }}>
                  🌐 Create Room
                </span>
                <span style={{ fontSize: '12px', color: '#bfdbfe' }}>
                  Invite friends to play together online
                </span>
              </div>
              <span style={{ fontSize: '24px' }}>➡️</span>
            </button>

            {/* Join Room Form */}
            <div
              style={{
                backgroundColor: 'rgba(15, 23, 42, 0.8)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '12px',
                padding: '16px 20px',
              }}
            >
              <span style={{ fontSize: '14px', fontWeight: 700, color: '#e2e8f0', display: 'block', marginBottom: '8px' }}>
                🔗 Join Friend Room
              </span>
              <form onSubmit={handleJoinSubmit} style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="text"
                  placeholder="Room Code (e.g. ROOM12)"
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value)}
                  style={{
                    flex: 1,
                    padding: '10px 14px',
                    borderRadius: '8px',
                    backgroundColor: '#1e293b',
                    border: '1px solid #475569',
                    color: '#f8fafc',
                    fontSize: '14px',
                    outline: 'none',
                  }}
                />
                <button
                  type="submit"
                  style={{
                    padding: '10px 18px',
                    borderRadius: '8px',
                    backgroundColor: '#eab308',
                    color: '#78350f',
                    fontSize: '14px',
                    fontWeight: 800,
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  Join Room
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Mode Select Modal (Singleplayer) */}
      {singleplayerModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: '16px',
          }}
        >
          <div
            style={{
              backgroundColor: '#0f172a',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: '16px',
              padding: '24px',
              width: '100%',
              maxWidth: '360px',
              textAlign: 'center',
            }}
          >
            <h3 style={{ fontSize: '18px', fontWeight: 800, marginBottom: '14px' }}>
              Select Singleplayer Mode
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button
                type="button"
                onClick={() => {
                  setSingleplayerModalOpen(false);
                  onStartSingleplayer('4P');
                }}
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  backgroundColor: '#16a34a',
                  color: '#fff',
                  fontWeight: 800,
                  fontSize: '15px',
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                4 Players (4P) - Standard
              </button>
              <button
                type="button"
                onClick={() => {
                  setSingleplayerModalOpen(false);
                  onStartSingleplayer('3P');
                }}
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  backgroundColor: '#0284c7',
                  color: '#fff',
                  fontWeight: 800,
                  fontSize: '15px',
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                3 Players (3P) - Fast
              </button>
              <button
                type="button"
                onClick={() => setSingleplayerModalOpen(false)}
                style={{
                  padding: '8px',
                  borderRadius: '8px',
                  backgroundColor: '#334155',
                  color: '#cbd5e1',
                  fontWeight: 600,
                  fontSize: '13px',
                  border: 'none',
                  cursor: 'pointer',
                  marginTop: '6px',
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mode Select Modal (Create Room) */}
      {createRoomModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: '16px',
          }}
        >
          <div
            style={{
              backgroundColor: '#0f172a',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: '16px',
              padding: '24px',
              width: '100%',
              maxWidth: '360px',
              textAlign: 'center',
            }}
          >
            <h3 style={{ fontSize: '18px', fontWeight: 800, marginBottom: '14px' }}>
              Create Room
            </h3>

            {/* Tempo Selector */}
            <div style={{ marginBottom: '16px', textAlign: 'left' }}>
              <label
                style={{
                  fontSize: '12px',
                  fontWeight: 700,
                  color: '#94a3b8',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  display: 'block',
                  marginBottom: '6px',
                }}
              >
                Tempo Permainan
              </label>
              <div
                role="group"
                aria-label="Room Tempo"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '8px',
                  backgroundColor: '#1e293b',
                  padding: '4px',
                  borderRadius: '10px',
                }}
              >
                <button
                  type="button"
                  aria-pressed={selectedTempo === 'casual'}
                  onClick={() => setSelectedTempo('casual')}
                  style={{
                    padding: '8px 6px',
                    borderRadius: '8px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '12px',
                    fontWeight: 700,
                    backgroundColor: selectedTempo === 'casual' ? '#10b981' : 'transparent',
                    color: selectedTempo === 'casual' ? '#ffffff' : '#94a3b8',
                    transition: 'all 0.15s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '2px',
                  }}
                >
                  <span style={{ fontWeight: 800 }}>Santai (60s / 20s)</span>
                  <span style={{ fontSize: '10px', opacity: 0.9 }}>Rekomendasi Keluarga</span>
                </button>
                <button
                  type="button"
                  aria-pressed={selectedTempo === 'fast'}
                  onClick={() => setSelectedTempo('fast')}
                  style={{
                    padding: '8px 6px',
                    borderRadius: '8px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '12px',
                    fontWeight: 700,
                    backgroundColor: selectedTempo === 'fast' ? '#3b82f6' : 'transparent',
                    color: selectedTempo === 'fast' ? '#ffffff' : '#94a3b8',
                    transition: 'all 0.15s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '2px',
                  }}
                >
                  <span style={{ fontWeight: 800 }}>Cepat (30s / 10s)</span>
                  <span style={{ fontSize: '10px', opacity: 0.9 }}>Cepat</span>
                </button>
              </div>
            </div>

            {/* Mode Selector */}
            <div style={{ textAlign: 'left', marginBottom: '8px' }}>
              <label
                style={{
                  fontSize: '12px',
                  fontWeight: 700,
                  color: '#94a3b8',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  display: 'block',
                  marginBottom: '6px',
                }}
              >
                Pilih Mode
              </label>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button
                type="button"
                onClick={() => {
                  setCreateRoomModalOpen(false);
                  onCreateRoom('4P', selectedTempo);
                }}
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  backgroundColor: '#2563eb',
                  color: '#fff',
                  fontWeight: 800,
                  fontSize: '15px',
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                4 Players (4P) - Standard
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreateRoomModalOpen(false);
                  onCreateRoom('3P', selectedTempo);
                }}
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  backgroundColor: '#7c3aed',
                  color: '#fff',
                  fontWeight: 800,
                  fontSize: '15px',
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                3 Players (3P) - Fast
              </button>
              <button
                type="button"
                onClick={() => setCreateRoomModalOpen(false)}
                style={{
                  padding: '8px',
                  borderRadius: '8px',
                  backgroundColor: '#334155',
                  color: '#cbd5e1',
                  fontWeight: 600,
                  fontSize: '13px',
                  border: 'none',
                  cursor: 'pointer',
                  marginTop: '6px',
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
