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
  MahjongTileIcon,
  LightbulbIcon,
} from './icons.js';
import { Language, t } from '../i18n/translations.js';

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
  onOpenHowToPlay?: () => void;
  onLogoTap?: () => void;
  hintsEnabled?: boolean;
  onToggleHints?: () => void;
  errorMessage?: string | null;
  language?: Language;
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
  onOpenHowToPlay,
  onLogoTap,
  hintsEnabled = false,
  onToggleHints,
  errorMessage = null,
  language = 'en',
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
        .catch(() => { });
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
      aria-label={t(language, 'lobby.regionLabel')}
      className={`lobby-container flex flex-col items-center justify-center ${className}`}
      style={{
        position: 'relative',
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
          marginBottom: '10px',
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
              {t(language, 'common.player')}
            </span>
            <span style={{ fontSize: '14px', fontWeight: 600, color: '#f8fafc' }}>
              {nickname}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          <button
            type="button"
            data-testid="lobby-how-to-btn"
            onClick={() => onOpenHowToPlay?.()}
            aria-label={t(language, 'lobby.howTo')}
            style={{
              display: 'inline-flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '2px',
              padding: '5px 10px',
              borderRadius: '8px',
              backgroundColor: 'rgba(217, 119, 6, 0.14)',
              border: '1px solid rgba(245, 158, 11, 0.35)',
              color: '#fbbf24',
              cursor: 'pointer',
              transition: 'background 0.15s ease, border-color 0.15s ease',
              flexShrink: 0,
            }}
          >
            <MahjongTileIcon size={20} />
            <span style={{ fontSize: '10px', fontWeight: 600, lineHeight: 1.1, whiteSpace: 'nowrap' }}>
              {t(language, 'lobby.howTo')}
            </span>
          </button>

          <button
            type="button"
            onClick={onChangeNickname}
            aria-label={t(language, 'lobby.changeName')}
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
            <span>{t(language, 'lobby.changeName')}</span>
          </button>
        </div>
      </div>

      {/* Neutral Game Hints Toggle Pill */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          width: '100%',
          marginBottom: '14px',
        }}
      >
        <button
          type="button"
          data-testid="lobby-hints-toggle"
          aria-pressed={Boolean(hintsEnabled)}
          onClick={() => onToggleHints?.()}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '6px 12px',
            borderRadius: '999px',
            backgroundColor: hintsEnabled
              ? 'rgba(217, 119, 6, 0.14)'
              : 'rgba(15, 26, 20, 0.85)',
            border: hintsEnabled
              ? '1px solid rgba(245, 158, 11, 0.4)'
              : '1px solid rgba(255, 255, 255, 0.1)',
            color: hintsEnabled ? '#fde68a' : '#94a3b8',
            fontSize: '12px',
            fontWeight: 500,
            cursor: 'pointer',
            transition: 'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease',
          }}
        >
          <span style={{ display: 'inline-flex', color: hintsEnabled ? '#f59e0b' : '#64748b' }}>
            <LightbulbIcon size={14} />
          </span>
          <span>{t(language, 'lobby.gameHints')}</span>
          <span
            style={{
              padding: '1px 7px',
              borderRadius: '999px',
              fontSize: '10px',
              fontWeight: 600,
              letterSpacing: '0.03em',
              textTransform: 'uppercase',
              backgroundColor: hintsEnabled
                ? 'rgba(245, 158, 11, 0.22)'
                : 'rgba(255, 255, 255, 0.08)',
              color: hintsEnabled ? '#fbbf24' : '#94a3b8',
            }}
          >
            {t(language, hintsEnabled ? 'lobby.gameHintsOn' : 'lobby.gameHintsOff')}
          </span>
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
            background: 'linear-gradient(135deg, rgba(22, 42, 32, 0.96) 0%, rgba(13, 25, 19, 0.96) 100%)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            borderRadius: '16px',
            padding: '24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '18px',
            boxShadow: '0 12px 32px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.1)',
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <span
              style={{
                fontSize: '11px',
                color: '#94a3b8',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                fontWeight: 600,
              }}
            >
              {t(language, 'waiting.title')} ({waitingRoomState.mode}
              {waitingRoomState.tempo
                ? ` • ${t(language, waitingRoomState.tempo === 'fast' ? 'waiting.tempoFast' : 'waiting.tempoCasual')}`
                : ''}
              )
            </span>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                marginTop: '6px',
              }}
            >
              <h2
                style={{
                  fontSize: '28px',
                  fontWeight: 600,
                  color: '#fbbf24',
                  letterSpacing: '0.1em',
                  margin: 0,
                  fontVariantNumeric: 'tabular-nums',
                  textShadow: '0 2px 10px rgba(245, 158, 11, 0.4)',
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
                  padding: '6px 11px',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(245, 158, 11, 0.12)',
                  color: '#fbbf24',
                  border: '1px solid rgba(245, 158, 11, 0.3)',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  boxShadow: '0 2px 6px rgba(0, 0, 0, 0.2)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'rgba(245, 158, 11, 0.2)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'rgba(245, 158, 11, 0.12)';
                }}
              >
                {copied ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
                <span>{t(language, copied ? 'waiting.copied' : 'waiting.copyCode')}</span>
              </button>
            </div>
          </div>

          {/* Seat List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span style={{ fontSize: '12px', fontWeight: 500, color: '#94a3b8' }}>
              {t(language, 'waiting.seats', {
                count: waitingRoomState.players.length,
                max: waitingRoomState.mode === '3P' ? 3 : 4,
              })}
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
                        {player ? player.nickname : t(language, 'waiting.emptySeat', { num: seatIdx + 1 })}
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
                          <span>
                            {t(
                              language,
                              player.isHost
                                ? 'waiting.roleHost'
                                : player.isBot
                                ? 'waiting.roleBot'
                                : 'waiting.rolePlayer'
                            )}
                          </span>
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
                      <span>{t(language, 'waiting.addBot')}</span>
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
                      <span>{t(language, 'waiting.startGame')}</span>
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
                <span>{t(language, 'waiting.leaveRoom')}</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        // Main Lobby Menu
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Title Header with Parlor Tile Crest */}
          <div style={{ textAlign: 'center', marginBottom: '4px' }}>
            <div
              data-testid="lobby-brand-logo"
              onClick={onLogoTap}
              style={{
                display: 'inline-flex',
                flexDirection: 'column',
                alignItems: 'center',
                cursor: 'pointer',
              }}
            >
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 58,
                  height: 58,
                  borderRadius: '14px',
                  background: 'linear-gradient(135deg, rgba(217, 119, 6, 0.22) 0%, rgba(13, 95, 56, 0.25) 100%)',
                  border: '1px solid rgba(245, 158, 11, 0.35)',
                  boxShadow: '0 8px 20px -4px rgba(0, 0, 0, 0.5), inset 0 1px 1px rgba(255, 255, 255, 0.2)',
                  marginBottom: '12px',
                }}
              >
                <span style={{ fontSize: '30px', filter: 'drop-shadow(0 2px 6px rgba(0, 0, 0, 0.6))' }}>🀄</span>
              </div>
              <h1
                style={{
                  fontSize: '32px',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  color: '#f8fafc',
                  margin: '0 0 6px 0',
                  lineHeight: 1.1,
                  textShadow: '0 2px 10px rgba(0, 0, 0, 0.5)',
                }}
              >
                MaciokPro
              </h1>
            </div>
            <p style={{ fontSize: '13px', color: '#94a3b8', margin: 0, letterSpacing: '0.02em' }}>
              {t(language, 'lobby.subtitle')}
            </p>
          </div>

          {/* Action Cards */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            {/* Singleplayer Button */}
            <button
              type="button"
              onClick={() => setSingleplayerModalOpen(true)}
              style={{
                padding: '16px 20px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, rgba(22, 42, 32, 0.95) 0%, rgba(14, 26, 20, 0.95) 100%)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                transition: 'all 0.15s cubic-bezier(0.16, 1, 0.3, 1)',
                boxShadow: '0 4px 14px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = 'rgba(16, 185, 129, 0.5)';
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.boxShadow = '0 6px 18px rgba(0, 0, 0, 0.45), 0 0 12px rgba(16, 185, 129, 0.2)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.12)';
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 4px 14px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.08)';
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', textAlign: 'left' }}>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: '10px',
                    background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.25) 0%, rgba(16, 185, 129, 0.08) 100%)',
                    color: '#34d399',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    border: '1px solid rgba(16, 185, 129, 0.35)',
                    boxShadow: '0 2px 6px rgba(0, 0, 0, 0.2)',
                  }}
                >
                  <GamepadIcon size={20} />
                </div>
                <div>
                  <span style={{ fontSize: '16px', fontWeight: 600, display: 'block', color: '#f8fafc', letterSpacing: '0.01em' }}>
                    {t(language, 'lobby.singleplayer')}
                  </span>
                  <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                    {t(language, 'lobby.singleplayerDesc')}
                  </span>
                </div>
              </div>
              <ArrowRightIcon size={18} color="#94a3b8" />
            </button>

            {/* Create Room Button */}
            <button
              type="button"
              onClick={() => setCreateRoomModalOpen(true)}
              style={{
                padding: '16px 20px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, rgba(22, 42, 32, 0.95) 0%, rgba(14, 26, 20, 0.95) 100%)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'pointer',
                transition: 'all 0.15s cubic-bezier(0.16, 1, 0.3, 1)',
                boxShadow: '0 4px 14px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = 'rgba(59, 130, 246, 0.5)';
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.boxShadow = '0 6px 18px rgba(0, 0, 0, 0.45), 0 0 12px rgba(59, 130, 246, 0.2)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.12)';
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 4px 14px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.08)';
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', textAlign: 'left' }}>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: '10px',
                    background: 'linear-gradient(135deg, rgba(59, 130, 246, 0.25) 0%, rgba(59, 130, 246, 0.08) 100%)',
                    color: '#60a5fa',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    border: '1px solid rgba(59, 130, 246, 0.35)',
                    boxShadow: '0 2px 6px rgba(0, 0, 0, 0.2)',
                  }}
                >
                  <GlobeIcon size={20} />
                </div>
                <div>
                  <span style={{ fontSize: '16px', fontWeight: 600, display: 'block', color: '#f8fafc', letterSpacing: '0.01em' }}>
                    {t(language, 'lobby.createRoom')}
                  </span>
                  <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                    {t(language, 'lobby.createRoomDesc')}
                  </span>
                </div>
              </div>
              <ArrowRightIcon size={18} color="#94a3b8" />
            </button>

            {/* Join Room Form */}
            <div
              style={{
                background: 'linear-gradient(135deg, rgba(22, 42, 32, 0.95) 0%, rgba(14, 26, 20, 0.95) 100%)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                borderRadius: '12px',
                padding: '18px 20px',
                boxShadow: '0 4px 14px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <div
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '6px',
                    backgroundColor: 'rgba(217, 119, 6, 0.15)',
                    color: '#f59e0b',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <LinkIcon size={14} />
                </div>
                <span style={{ fontSize: '14px', fontWeight: 600, color: '#f1f5f9', letterSpacing: '0.01em' }}>
                  {t(language, 'lobby.joinRoom')}
                </span>
              </div>
              <form onSubmit={handleJoinSubmit} style={{ display: 'flex', gap: '10px' }}>
                <input
                  type="text"
                  placeholder={t(language, 'lobby.roomCodePlaceholder')}
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value)}
                  style={{
                    flex: 1,
                    padding: '10px 14px',
                    borderRadius: '8px',
                    backgroundColor: '#0a150f',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    color: '#f8fafc',
                    fontSize: '13px',
                    fontWeight: 500,
                    outline: 'none',
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    boxShadow: 'inset 0 1px 3px rgba(0, 0, 0, 0.4)',
                  }}
                />
                <button
                  type="submit"
                  style={{
                    padding: '10px 20px',
                    borderRadius: '8px',
                    background: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
                    color: '#ffffff',
                    fontSize: '13px',
                    fontWeight: 600,
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    boxShadow: '0 2px 8px rgba(217, 119, 6, 0.4)',
                    whiteSpace: 'nowrap',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-1px)';
                    e.currentTarget.style.boxShadow = '0 4px 12px rgba(217, 119, 6, 0.5)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = '0 2px 8px rgba(217, 119, 6, 0.4)';
                  }}
                >
                  {t(language, 'lobby.joinRoom')}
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
              {t(language, 'lobby.selectSingleplayerMode')}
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
                {t(language, 'lobby.mode4p')}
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
                {t(language, 'lobby.mode3p')}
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
                {t(language, 'common.cancel')}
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
              {t(language, 'lobby.createRoom')}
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
                {t(language, 'lobby.tempoLabel')}
              </label>
              <div
                role="group"
                aria-label={t(language, 'lobby.tempoGroupAria')}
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
                  <span style={{ fontWeight: 600 }}>{t(language, 'lobby.tempoCasual')}</span>
                  <span style={{ fontSize: '10px', opacity: 0.8 }}>{t(language, 'lobby.tempoCasualSub')}</span>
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
                  <span style={{ fontWeight: 600 }}>{t(language, 'lobby.tempoFast')}</span>
                  <span style={{ fontSize: '10px', opacity: 0.8 }}>{t(language, 'lobby.tempoFastSub')}</span>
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
                {t(language, 'lobby.selectMode')}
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
                {t(language, 'lobby.mode4p')}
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
                {t(language, 'lobby.mode3p')}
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
                {t(language, 'common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
