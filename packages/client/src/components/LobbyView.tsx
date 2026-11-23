import React, { useState } from 'react';
import { GameMode, RoomTempo } from '@mahcok/shared';
import {
  UserIcon,
  EditIcon,
  CopyIcon,
  CheckIcon,
  BotIcon,
  ChairIcon,
  CrownIcon,
  PlayIcon,
  LogOutIcon,
  GamepadIcon,
  GlobeIcon,
  LinkIcon,
  ArrowRightIcon,
  PlusIcon,
} from './icons.js';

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
      className={`lobby-container flex flex-col items-center justify-center ${className}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        maxHeight: '100%',
        overflowY: 'auto',
        padding: '24px 16px',
        color: '#f8fafc',
        maxWidth: '520px',
        margin: '0 auto',
        width: '100%',
        boxSizing: 'border-box',
      }}
    >
      {/* Top Profile Card */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          backgroundColor: 'rgba(15, 26, 20, 0.85)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: '10px',
          padding: '10px 16px',
          marginBottom: '20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: '8px',
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#94a3b8',
              flexShrink: 0,
            }}
          >
            <UserIcon size={17} />
          </div>
          <div>
            <span style={{ fontSize: '11px', color: '#64748b', display: 'block', lineHeight: 1.2 }}>
              Pemain
            </span>
            <span style={{ fontSize: '14px', fontWeight: 600, color: '#f8fafc' }}>
              {nickname}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onChangeNickname}
          aria-label="Change Name"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 12px',
            borderRadius: '6px',
            backgroundColor: 'rgba(255, 255, 255, 0.06)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            color: '#cbd5e1',
            fontSize: '12px',
            fontWeight: 500,
            cursor: 'pointer',
            transition: 'background 0.15s ease',
          }}
        >
          <EditIcon size={13} />
          <span>Change Name</span>
        </button>
      </div>

      {/* Error Message Alert */}
      {errorMessage && (
        <div
          role="alert"
          style={{
            width: '100%',
            padding: '10px 14px',
            borderRadius: '8px',
            backgroundColor: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: '#fca5a5',
            fontSize: '13px',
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
            backgroundColor: 'rgba(15, 26, 20, 0.92)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: '12px',
            padding: '24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.4)',
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <span
              style={{
                fontSize: '11px',
                color: '#64748b',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                fontWeight: 500,
              }}
            >
              Waiting Room ({waitingRoomState.mode}
              {waitingRoomState.tempo
                ? ` • ${waitingRoomState.tempo === 'fast' ? 'Cepat' : 'Santai'}`
                : ''}
              )
            </span>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                marginTop: '4px',
              }}
            >
              <h2
                style={{
                  fontSize: '26px',
                  fontWeight: 600,
                  color: '#f59e0b',
                  letterSpacing: '0.08em',
                  margin: 0,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {waitingRoomState.roomId}
              </h2>
              <button
                type="button"
                onClick={() => handleCopyCode(waitingRoomState.roomId)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '5px 9px',
                  borderRadius: '6px',
                  backgroundColor: 'rgba(255, 255, 255, 0.06)',
                  color: '#93c5fd',
                  border: '1px solid rgba(59, 130, 246, 0.3)',
                  fontSize: '11px',
                  fontWeight: 500,
                  cursor: 'pointer',
                  transition: 'background 0.15s ease',
                }}
              >
                {copied ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
                <span>{copied ? 'Copied' : 'Copy Code'}</span>
              </button>
            </div>
          </div>

          {/* Seat List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span style={{ fontSize: '12px', fontWeight: 500, color: '#94a3b8' }}>
              Kursi Pemain ({waitingRoomState.players.length} /{' '}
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
                      padding: '8px 12px',
                      borderRadius: '8px',
                      backgroundColor: player
                        ? 'rgba(25, 40, 31, 0.7)'
                        : 'rgba(255, 255, 255, 0.02)',
                      border: player
                        ? '1px solid rgba(255, 255, 255, 0.12)'
                        : '1px dashed rgba(255, 255, 255, 0.08)',
                    }}
                  >
                    <span
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: player ? (player.isBot ? '#94a3b8' : '#60a5fa') : '#475569',
                      }}
                    >
                      {player ? (
                        player.isBot ? (
                          <BotIcon size={16} />
                        ) : (
                          <UserIcon size={16} />
                        )
                      ) : (
                        <ChairIcon size={16} />
                      )}
                    </span>
                    <div style={{ overflow: 'hidden' }}>
                      <span
                        style={{
                          fontSize: '13px',
                          fontWeight: 500,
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
                        <span
                          style={{
                            fontSize: '11px',
                            color: player.isHost ? '#f59e0b' : '#64748b',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                          }}
                        >
                          {player.isHost && <CrownIcon size={11} />}
                          <span>{player.isHost ? 'Host' : player.isBot ? 'Bot' : 'Pemain'}</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Waiting Room Actions */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              marginTop: '8px',
            }}
          >
            {waitingRoomState.isHost && (
              <div style={{ display: 'flex', gap: '8px' }}>
                {waitingRoomState.players.length < (waitingRoomState.mode === '3P' ? 3 : 4) &&
                  onAddBot && (
                    <button
                      type="button"
                      onClick={onAddBot}
                      style={{
                        flex: 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        backgroundColor: 'rgba(255, 255, 255, 0.08)',
                        color: '#f8fafc',
                        fontSize: '13px',
                        fontWeight: 500,
                        border: '1px solid rgba(255, 255, 255, 0.12)',
                        cursor: 'pointer',
                        transition: 'background 0.15s ease',
                      }}
                    >
                      <PlusIcon size={14} />
                      <span>Add AI Bot</span>
                    </button>
                  )}
                {onStartGame && (() => {
                  const requiredSeats = waitingRoomState.mode === '3P' ? 3 : 4;
                  const canStartGame = Boolean(
                    waitingRoomState.canStart &&
                      waitingRoomState.players.length >= requiredSeats
                  );
                  return (
                    <button
                      type="button"
                      disabled={!canStartGame}
                      onClick={canStartGame ? onStartGame : undefined}
                      className={!canStartGame ? 'opacity-50 cursor-not-allowed' : ''}
                      style={{
                        flex: 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        backgroundColor: canStartGame ? '#15803d' : '#1f2937',
                        color: canStartGame ? '#ffffff' : '#6b7280',
                        fontSize: '13px',
                        fontWeight: 600,
                        border: 'none',
                        cursor: canStartGame ? 'pointer' : 'not-allowed',
                        transition: 'background 0.15s ease',
                      }}
                    >
                      <PlayIcon size={14} />
                      <span>Start Game</span>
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
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '8px 12px',
                  borderRadius: '6px',
                  backgroundColor: 'transparent',
                  color: '#94a3b8',
                  fontSize: '12px',
                  fontWeight: 500,
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  cursor: 'pointer',
                  transition: 'background 0.15s ease, color 0.15s ease',
                }}
              >
                <LogOutIcon size={13} />
                <span>Leave Room</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        // Main Lobby Menu
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Title Header */}
          <div style={{ textAlign: 'center' }}>
            <h1
              style={{
                fontSize: '30px',
                fontWeight: 600,
                letterSpacing: '0.06em',
                color: '#f8fafc',
                margin: '0 0 4px 0',
                lineHeight: 1.2,
              }}
            >
              Mahcok
            </h1>
            <p style={{ fontSize: '13px', color: '#94a3b8', margin: 0 }}>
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
                padding: '16px 18px',
                borderRadius: '10px',
                backgroundColor: 'rgba(20, 34, 26, 0.85)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                transition: 'border-color 0.15s ease, background 0.15s ease',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.25)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', textAlign: 'left' }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: '8px',
                    backgroundColor: 'rgba(16, 185, 129, 0.12)',
                    color: '#34d399',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <GamepadIcon size={18} />
                </div>
                <div>
                  <span style={{ fontSize: '15px', fontWeight: 600, display: 'block', color: '#f8fafc' }}>
                    Singleplayer
                  </span>
                  <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                    Latihan offline melawan AI Bot
                  </span>
                </div>
              </div>
              <ArrowRightIcon size={16} color="#64748b" />
            </button>

            {/* Create Room Button */}
            <button
              type="button"
              onClick={() => setCreateRoomModalOpen(true)}
              style={{
                padding: '16px 18px',
                borderRadius: '10px',
                backgroundColor: 'rgba(20, 34, 26, 0.85)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                transition: 'border-color 0.15s ease, background 0.15s ease',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.25)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', textAlign: 'left' }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: '8px',
                    backgroundColor: 'rgba(59, 130, 246, 0.12)',
                    color: '#60a5fa',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <GlobeIcon size={18} />
                </div>
                <div>
                  <span style={{ fontSize: '15px', fontWeight: 600, display: 'block', color: '#f8fafc' }}>
                    Create Room
                  </span>
                  <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                    Host meja online dan undang teman
                  </span>
                </div>
              </div>
              <ArrowRightIcon size={16} color="#64748b" />
            </button>

            {/* Join Room Form */}
            <div
              style={{
                backgroundColor: 'rgba(20, 34, 26, 0.85)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '10px',
                padding: '16px 18px',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.25)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                <LinkIcon size={15} color="#94a3b8" />
                <span style={{ fontSize: '13px', fontWeight: 500, color: '#cbd5e1' }}>
                  Join Room
                </span>
              </div>
              <form onSubmit={handleJoinSubmit} style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="text"
                  placeholder="Kode Room (misal: ROOM12)"
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value)}
                  style={{
                    flex: 1,
                    padding: '9px 12px',
                    borderRadius: '6px',
                    backgroundColor: '#0c1611',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    color: '#f8fafc',
                    fontSize: '13px',
                    outline: 'none',
                    letterSpacing: '0.04em',
                  }}
                />
                <button
                  type="submit"
                  style={{
                    padding: '9px 16px',
                    borderRadius: '6px',
                    backgroundColor: '#d97706',
                    color: '#ffffff',
                    fontSize: '13px',
                    fontWeight: 500,
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'background 0.15s ease',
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
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: '16px',
          }}
        >
          <div
            style={{
              backgroundColor: '#112018',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              borderRadius: '12px',
              padding: '24px',
              width: '100%',
              maxWidth: '360px',
              textAlign: 'center',
              boxShadow: '0 16px 32px rgba(0, 0, 0, 0.5)',
            }}
          >
            <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#f8fafc', margin: '0 0 16px 0' }}>
              Select Singleplayer Mode
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button
                type="button"
                onClick={() => {
                  setSingleplayerModalOpen(false);
                  onStartSingleplayer('4P');
                }}
                style={{
                  padding: '11px',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                  color: '#f8fafc',
                  fontWeight: 500,
                  fontSize: '14px',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  cursor: 'pointer',
                  transition: 'background 0.15s ease',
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
                  padding: '11px',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                  color: '#f8fafc',
                  fontWeight: 500,
                  fontSize: '14px',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  cursor: 'pointer',
                  transition: 'background 0.15s ease',
                }}
              >
                3 Players (3P) - Fast
              </button>
              <button
                type="button"
                onClick={() => setSingleplayerModalOpen(false)}
                style={{
                  padding: '8px',
                  borderRadius: '6px',
                  backgroundColor: 'transparent',
                  color: '#94a3b8',
                  fontWeight: 500,
                  fontSize: '12px',
                  border: 'none',
                  cursor: 'pointer',
                  marginTop: '4px',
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
            backgroundColor: 'rgba(0, 0, 0, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: '16px',
          }}
        >
          <div
            style={{
              backgroundColor: '#112018',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              borderRadius: '12px',
              padding: '24px',
              width: '100%',
              maxWidth: '360px',
              textAlign: 'center',
              boxShadow: '0 16px 32px rgba(0, 0, 0, 0.5)',
            }}
          >
            <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#f8fafc', margin: '0 0 16px 0' }}>
              Create Room
            </h3>

            {/* Tempo Selector */}
            <div style={{ marginBottom: '16px', textAlign: 'left' }}>
              <label
                style={{
                  fontSize: '11px',
                  fontWeight: 500,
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
                  gap: '6px',
                  backgroundColor: '#0c1611',
                  padding: '3px',
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                }}
              >
                <button
                  type="button"
                  aria-pressed={selectedTempo === 'casual'}
                  onClick={() => setSelectedTempo('casual')}
                  style={{
                    padding: '8px 6px',
                    borderRadius: '6px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '12px',
                    fontWeight: 500,
                    backgroundColor:
                      selectedTempo === 'casual' ? 'rgba(217, 119, 6, 0.25)' : 'transparent',
                    color: selectedTempo === 'casual' ? '#f59e0b' : '#94a3b8',
                    transition: 'background 0.15s ease, color 0.15s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '2px',
                  }}
                >
                  <span style={{ fontWeight: 600 }}>Santai (60s / 20s)</span>
                  <span style={{ fontSize: '10px', opacity: 0.8 }}>Rekomendasi</span>
                </button>
                <button
                  type="button"
                  aria-pressed={selectedTempo === 'fast'}
                  onClick={() => setSelectedTempo('fast')}
                  style={{
                    padding: '8px 6px',
                    borderRadius: '6px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '12px',
                    fontWeight: 500,
                    backgroundColor:
                      selectedTempo === 'fast' ? 'rgba(59, 130, 246, 0.25)' : 'transparent',
                    color: selectedTempo === 'fast' ? '#60a5fa' : '#94a3b8',
                    transition: 'background 0.15s ease, color 0.15s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '2px',
                  }}
                >
                  <span style={{ fontWeight: 600 }}>Cepat (30s / 10s)</span>
                  <span style={{ fontSize: '10px', opacity: 0.8 }}>Kompetitif</span>
                </button>
              </div>
            </div>

            {/* Mode Selector */}
            <div style={{ textAlign: 'left', marginBottom: '6px' }}>
              <label
                style={{
                  fontSize: '11px',
                  fontWeight: 500,
                  color: '#94a3b8',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  display: 'block',
                }}
              >
                Pilih Mode
              </label>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button
                type="button"
                onClick={() => {
                  setCreateRoomModalOpen(false);
                  onCreateRoom('4P', selectedTempo);
                }}
                style={{
                  padding: '11px',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                  color: '#f8fafc',
                  fontWeight: 500,
                  fontSize: '14px',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  cursor: 'pointer',
                  transition: 'background 0.15s ease',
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
                  padding: '11px',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                  color: '#f8fafc',
                  fontWeight: 500,
                  fontSize: '14px',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  cursor: 'pointer',
                  transition: 'background 0.15s ease',
                }}
              >
                3 Players (3P) - Fast
              </button>
              <button
                type="button"
                onClick={() => setCreateRoomModalOpen(false)}
                style={{
                  padding: '8px',
                  borderRadius: '6px',
                  backgroundColor: 'transparent',
                  color: '#94a3b8',
                  fontWeight: 500,
                  fontSize: '12px',
                  border: 'none',
                  cursor: 'pointer',
                  marginTop: '4px',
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
