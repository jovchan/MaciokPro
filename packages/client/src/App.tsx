import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  GameMode,
  RoomTempo,
  ClaimActionType,
  Tile,
  Meld,
  PublicTableState,
  PublicPlayerState,
} from '@mahcok/shared';
import { usePlayerProfile } from './hooks/usePlayerProfile.js';
import { useLocalGame } from './hooks/useLocalGame.js';
import { useSocketGame } from './hooks/useSocketGame.js';
import { NicknameModal } from './components/NicknameModal.js';
import { LobbyView, WaitingRoomState } from './components/LobbyView.js';
import { TableCenter } from './components/TableCenter.js';
import { OpponentView } from './components/OpponentView.js';
import { HandView } from './components/HandView.js';
import { ClaimOverlay } from './components/ClaimOverlay.js';
import { VictoryModal } from './components/VictoryModal.js';
import {
  playTileClick,
  playTileDiscard,
  playDiceRoll,
  playHuVictory,
  playClaimChime,
  isMuted,
  toggleMute,
} from './utils/audio.js';
import { triggerHaptic } from './utils/haptics.js';

export type AppView = 'lobby' | 'singleplayer' | 'multiplayer';

export const App: React.FC = () => {
  const profile = usePlayerProfile();
  const [activeView, setActiveView] = useState<AppView>('lobby');
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [customHandOrder, setCustomHandOrder] = useState<Tile[] | null>(null);
  const [audioMuted, setAudioMuted] = useState<boolean>(() => isMuted());

  // Game hooks
  const localGame = useLocalGame({ nickname: profile.nickname });
  const socketGame = useSocketGame();

  // Watch for socket multiplayer game transitions
  useEffect(() => {
    if (socketGame.gameState) {
      if (
        socketGame.gameState.status === 'PLAYING' ||
        socketGame.gameState.status === 'CLAIM_PHASE' ||
        socketGame.gameState.status === 'ROUND_OVER'
      ) {
        if (activeView !== 'multiplayer') {
          setActiveView('multiplayer');
          playDiceRoll();
        }
      }
    }
  }, [socketGame.gameState, activeView]);

  // Determine current active game state and controls
  const isSingleplayer = activeView === 'singleplayer';
  const isMultiplayer = activeView === 'multiplayer';
  const isInGame = isSingleplayer || isMultiplayer;

  const currentGameState: PublicTableState | null = isSingleplayer
    ? localGame.gameState
    : isMultiplayer
    ? socketGame.gameState
    : null;

  const isPlayerTurn = isSingleplayer ? localGame.isPlayerTurn : socketGame.isPlayerTurn;
  const canAutoHu = isSingleplayer ? localGame.canAutoHu : socketGame.canAutoHu;
  const concealedKongs = isSingleplayer ? localGame.concealedKongs : socketGame.concealedKongs;
  const promotedKongs = isSingleplayer ? localGame.promotedKongs : socketGame.promotedKongs;
  const isSpectator = Boolean(currentGameState?.isSpectator);

  // Trigger turn haptic alert on transition to player turn
  const prevIsPlayerTurn = useRef(false);
  useEffect(() => {
    if (isPlayerTurn && !prevIsPlayerTurn.current) {
      triggerHaptic('turn');
    }
    prevIsPlayerTurn.current = isPlayerTurn;
  }, [isPlayerTurn]);

  // Compute whether claim overlay is visible
  const showClaimOverlay = Boolean(
    !isSpectator &&
      currentGameState?.claimOptions &&
      (currentGameState.claimOptions.canPong ||
        currentGameState.claimOptions.canKong ||
        currentGameState.claimOptions.canChow ||
        currentGameState.claimOptions.canHu)
  );

  // Track claim chimes and mobile haptic alerts
  const prevShowClaimOverlay = useRef(false);
  useEffect(() => {
    if (showClaimOverlay && !prevShowClaimOverlay.current) {
      playClaimChime();
      triggerHaptic('claim');
    }
    prevShowClaimOverlay.current = showClaimOverlay;
  }, [showClaimOverlay]);

  // Track round over victory chimes
  const prevRoundOver = useRef(false);
  useEffect(() => {
    const isOver = Boolean(
      currentGameState?.status === 'ROUND_OVER' || currentGameState?.roundResult
    );
    if (isOver && !prevRoundOver.current) {
      playHuVictory();
    }
    prevRoundOver.current = isOver;
  }, [currentGameState?.status, currentGameState?.roundResult]);

  // Audio Toggle
  const handleToggleAudio = () => {
    const nextMuted = toggleMute();
    setAudioMuted(nextMuted);
  };

  // Tile Selection & Discard
  const handleSelectTile = useCallback((tile: Tile) => {
    setSelectedTileId((prev) => (prev === tile.id ? null : tile.id));
    playTileClick();
    triggerHaptic('click');
  }, []);

  const handleReorderTiles = useCallback((newTiles: Tile[]) => {
    setCustomHandOrder(newTiles);
  }, []);

  const handleDiscard = useCallback(
    (tileId: string) => {
      if (!isPlayerTurn) return;
      setSelectedTileId(null);
      playTileDiscard();
      setCustomHandOrder((prev) => (prev ? prev.filter((t) => t.id !== tileId) : null));
      if (isSingleplayer) {
        localGame.discardTile(tileId);
      } else if (isMultiplayer) {
        socketGame.discardTile(tileId);
      }
    },
    [isPlayerTurn, isSingleplayer, isMultiplayer, localGame, socketGame]
  );

  const handleDiscardSelected = useCallback(() => {
    if (selectedTileId && isPlayerTurn) {
      handleDiscard(selectedTileId);
    }
  }, [selectedTileId, isPlayerTurn, handleDiscard]);

  // Claim Actions
  const handleClaimAction = useCallback(
    (action: ClaimActionType, tiles?: Tile[]) => {
      if (action === 'hu') {
        playHuVictory();
      }
      if (isSingleplayer) {
        localGame.claimAction(action, tiles);
      } else if (isMultiplayer) {
        socketGame.claimAction(action, tiles);
      }
    },
    [isSingleplayer, isMultiplayer, localGame, socketGame]
  );

  // Auto-Hu Trigger
  const handleTriggerHu = useCallback(() => {
    playHuVictory();
    if (isSingleplayer) {
      localGame.triggerAutoHu();
    } else if (isMultiplayer) {
      socketGame.claimAction('hu');
    }
  }, [isSingleplayer, isMultiplayer, localGame, socketGame]);

  // Kong Actions
  const handleDeclareConcealedKong = useCallback(
    (sample: Tile) => {
      if (isSingleplayer) {
        localGame.declareKong('concealed', sample);
      } else if (isMultiplayer) {
        socketGame.declareKong('concealed', { tileSample: sample });
      }
    },
    [isSingleplayer, isMultiplayer, localGame, socketGame]
  );

  const handleDeclarePromotedKong = useCallback(
    (tile: Tile) => {
      if (isSingleplayer) {
        localGame.declareKong('promoted', undefined, tile.id);
      } else if (isMultiplayer) {
        socketGame.declareKong('promoted', { tileId: tile.id });
      }
    },
    [isSingleplayer, isMultiplayer, localGame, socketGame]
  );

  // Next Round
  const handleNextRound = useCallback(() => {
    playDiceRoll();
    setCustomHandOrder(null);
    if (isSingleplayer) {
      localGame.nextRound();
    } else if (isMultiplayer) {
      socketGame.nextRound();
    }
  }, [isSingleplayer, isMultiplayer, localGame, socketGame]);

  // Leave Game / Meja
  const handleLeaveGame = useCallback(() => {
    setCustomHandOrder(null);
    if (isSingleplayer) {
      localGame.resetGame();
    } else if (isMultiplayer) {
      socketGame.leaveRoom();
    }
    setActiveView('lobby');
    setSelectedTileId(null);
  }, [isSingleplayer, isMultiplayer, localGame, socketGame]);

  // Singleplayer Start
  const handleStartSingleplayer = useCallback(
    (mode: GameMode) => {
      localGame.startGame(mode);
      setActiveView('singleplayer');
      setSelectedTileId(null);
      setCustomHandOrder(null);
      playDiceRoll();
    },
    [localGame]
  );

  // Multiplayer Actions
  const handleCreateRoom = useCallback(
    async (mode: GameMode, tempo: RoomTempo = 'casual') => {
      const res = await socketGame.createRoom(mode, profile.nickname, tempo);
      if (res.ok) {
        setActiveView('lobby');
      }
    },
    [socketGame, profile.nickname]
  );

  const handleJoinRoom = useCallback(
    async (roomId: string) => {
      const res = await socketGame.joinRoom(roomId, profile.nickname);
      if (res.ok) {
        setActiveView('lobby');
      }
    },
    [socketGame, profile.nickname]
  );

  // Build WaitingRoomState for LobbyView if socket is in WAITING_LOBBY
  const waitingRoomState: WaitingRoomState | null = useMemo(() => {
    if (!socketGame.gameState || socketGame.gameState.status !== 'WAITING_LOBBY') {
      return null;
    }
    const mySeat = socketGame.gameState.mySeat ?? 0;
    const effectiveHostSeat =
      socketGame.gameState.hostSeat ?? socketGame.gameState.dealerSeat;
    const requiredSeats = socketGame.gameState.mode === '3P' ? 3 : 4;
    const allPlayers = [
      ...(socketGame.gameState.mySeat !== undefined
        ? [
            {
              seat: mySeat,
              nickname: profile.nickname || 'Anda',
              isBot: false,
              isHost: effectiveHostSeat === mySeat,
            },
          ]
        : []),
      ...socketGame.gameState.opponents.map((opp) => ({
        seat: opp.seat,
        nickname: opp.nickname,
        isBot: opp.isBot,
        isHost: opp.seat === effectiveHostSeat,
      })),
    ].sort((a, b) => a.seat - b.seat);

    return {
      roomId: socketGame.gameState.roomId,
      mode: socketGame.gameState.mode,
      players: allPlayers,
      isHost: effectiveHostSeat === mySeat,
      canStart: allPlayers.length >= requiredSeats,
      tempo: socketGame.gameState.roomTempo,
    };
  }, [socketGame.gameState, profile.nickname]);

  // Compute map of player names and opponent positions for game table
  const playerNames = useMemo(() => {
    const names: Record<number, string> = {};
    if (!currentGameState) return names;

    if (currentGameState.mySeat !== undefined) {
      names[currentGameState.mySeat] = profile.nickname || 'Anda';
    }

    currentGameState.opponents.forEach((opp) => {
      names[opp.seat] = opp.nickname;
    });

    return names;
  }, [currentGameState, profile.nickname]);

  // Position opponents: left, top, right, bottom
  const positionedOpponents = useMemo(() => {
    if (!currentGameState) return [];
    const capacity = currentGameState.mode === '3P' ? 3 : 4;
    const isSpec = Boolean(currentGameState.isSpectator);

    if (isSpec) {
      // Spectator God-Eye Seat Anchoring:
      // 4P Mode: Seat 0 is Bottom, Seat 1 is Right, Seat 2 is Top, Seat 3 is Left.
      // 3P Mode: Seat 0 is Bottom, Seat 1 is Right, Seat 2 is Left (Top is omitted).
      return currentGameState.opponents.map((opp) => {
        let position: 'left' | 'top' | 'right' | 'bottom' = 'bottom';
        if (capacity === 4) {
          if (opp.seat === 0) position = 'bottom';
          else if (opp.seat === 1) position = 'right';
          else if (opp.seat === 2) position = 'top';
          else if (opp.seat === 3) position = 'left';
        } else {
          // 3P mode
          if (opp.seat === 0) position = 'bottom';
          else if (opp.seat === 1) position = 'right';
          else if (opp.seat === 2) position = 'left';
        }

        return {
          opponent: opp,
          position,
          isCurrentTurn: currentGameState.currentTurnSeat === opp.seat,
          isDealer: currentGameState.dealerSeat === opp.seat,
        };
      });
    }

    const mySeat = currentGameState.mySeat ?? 0;
    return currentGameState.opponents.map((opp) => {
      let position: 'left' | 'top' | 'right' | 'bottom' = 'top';

      if (capacity === 4) {
        const offset = (opp.seat - mySeat + 4) % 4;
        if (offset === 1) position = 'right';
        else if (offset === 2) position = 'top';
        else if (offset === 3) position = 'left';
      } else {
        // 3P mode
        const offset = (opp.seat - mySeat + 3) % 3;
        if (offset === 1) position = 'right';
        else if (offset === 2) position = 'left';
      }

      return {
        opponent: opp,
        position,
        isCurrentTurn: currentGameState.currentTurnSeat === opp.seat,
        isDealer: currentGameState.dealerSeat === opp.seat,
      };
    });
  }, [currentGameState]);

  // Discard list mapping for table center
  const allDiscards = useMemo(() => {
    if (!currentGameState) return [];
    const discardsMap: Record<number, Tile[]> = {};
    const mySeat = currentGameState.mySeat ?? 0;

    if (currentGameState.myDiscards) {
      discardsMap[mySeat] = currentGameState.myDiscards;
    }
    currentGameState.opponents.forEach((opp) => {
      discardsMap[opp.seat] = opp.discards;
    });

    return discardsMap;
  }, [currentGameState]);

  // Displayed hand respecting client-side drag reordering
  const displayHand = useMemo(() => {
    const serverHand = currentGameState?.myHand;
    if (!serverHand || serverHand.length === 0) return [];
    if (!customHandOrder || customHandOrder.length === 0) return serverHand;

    const serverMap = new Map(serverHand.map((t) => [t.id, t]));
    const result: Tile[] = [];
    const handled = new Set<string>();

    for (const t of customHandOrder) {
      const fresh = serverMap.get(t.id);
      if (fresh) {
        result.push(fresh);
        handled.add(t.id);
      }
    }

    for (const t of serverHand) {
      if (!handled.has(t.id)) {
        result.push(t);
      }
    }

    return result;
  }, [currentGameState?.myHand, customHandOrder]);

  const selectedTile = useMemo(() => {
    if (!displayHand || !selectedTileId) return null;
    return displayHand.find((t) => t.id === selectedTileId) || null;
  }, [displayHand, selectedTileId]);

  return (
    <div
      className="app-container h-[100dvh] max-h-[100dvh] overflow-hidden bg-[#0b1d14] text-white flex flex-col font-sans select-none"
      style={{
        height: '100dvh',
        maxHeight: '100dvh',
        overflow: 'hidden',
        backgroundColor: '#0b1d14',
        color: '#f8fafc',
        display: 'flex',
        flexDirection: 'column',
        margin: 0,
        padding: 0,
      }}
    >
      {/* Top Header Bar */}
      <header
        role="banner"
        className="app-header"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '4px 12px',
          minHeight: '44px',
          flexShrink: 0,
          backgroundColor: '#07150e',
          borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
          boxShadow: '0 2px 8px rgba(0,0,0,0.4)',
          zIndex: 40,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          <span style={{ fontSize: '20px', flexShrink: 0 }}>🀄</span>
          <div style={{ minWidth: 0 }}>
            <h1
              className="app-header-title"
              style={{
                fontSize: '15px',
                fontWeight: 900,
                letterSpacing: '0.04em',
                color: '#facc15',
                margin: 0,
                lineHeight: 1.1,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              <span className="title-full">Mahcok - Indonesian Mahjong</span>
              <span className="title-short">Mahcok</span>
            </h1>
            <span
              style={{
                fontSize: '10px',
                color: '#94a3b8',
                display: 'block',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {isInGame
                ? isSingleplayer
                  ? 'Singleplayer'
                  : `Room ${currentGameState?.roomId}`
                : 'Lobby'}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
          {/* Audio Mute/Unmute Toggle */}
          <button
            type="button"
            onClick={handleToggleAudio}
            aria-label={audioMuted ? 'Mute Audio: Off' : 'Audio Sound: On'}
            style={{
              padding: '4px 8px',
              borderRadius: '6px',
              backgroundColor: audioMuted ? 'rgba(239, 68, 68, 0.2)' : 'rgba(34, 197, 94, 0.2)',
              border: audioMuted ? '1px solid #ef4444' : '1px solid #22c55e',
              color: audioMuted ? '#fca5a5' : '#86efac',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <span>{audioMuted ? '🔇' : '🔊'}</span>
            <span className="header-audio-text">{audioMuted ? 'Mute' : 'Audio'}</span>
          </button>

          {/* Nickname / Change Name Button */}
          {profile.hasProfile && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <button
                type="button"
                onClick={() => profile.setIsEditing(true)}
                title="Click to change nickname"
                style={{
                  padding: '4px 8px',
                  borderRadius: '6px',
                  backgroundColor: '#1e293b',
                  border: '1px solid #475569',
                  color: '#e2e8f0',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  maxWidth: '100px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                <span>👤</span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{profile.nickname}</span>
              </button>
            </div>
          )}

          {/* Leave Game Button */}
          {isInGame && (
            <button
              type="button"
              onClick={handleLeaveGame}
              style={{
                padding: '4px 10px',
                borderRadius: '6px',
                backgroundColor: '#dc2626',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: 700,
                border: 'none',
                cursor: 'pointer',
                boxShadow: '0 2px 6px rgba(220, 38, 38, 0.4)',
                whiteSpace: 'nowrap',
              }}
            >
              🚪 Leave Table
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        {/* Onboarding / Change Nickname Modal */}
        <NicknameModal
          isOpen={profile.isEditing || !profile.hasProfile}
          initialNickname={profile.nickname}
          isInitial={!profile.hasProfile}
          onSave={(name) => {
            profile.setNickname(name);
            profile.setIsEditing(false);
          }}
          onClose={() => {
            if (profile.hasProfile) {
              profile.setIsEditing(false);
            }
          }}
        />

        {/* Host Left Notification Modal */}
        {socketGame.hostLeft && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Host Left Notification"
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.75)',
              backdropFilter: 'blur(6px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 100,
              padding: '16px',
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: '400px',
                backgroundColor: '#0f172a',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                borderRadius: '16px',
                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
                padding: '24px',
                color: '#f8fafc',
                textAlign: 'center',
              }}
            >
              <div style={{ marginBottom: '16px' }}>
                <span style={{ fontSize: '36px' }}>🚪</span>
                <h2 style={{ fontSize: '18px', fontWeight: 800, margin: '12px 0 6px 0', color: '#f87171' }}>
                  Host has left the table. The game session has ended.
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  socketGame.leaveRoom();
                  setActiveView('lobby');
                  setSelectedTileId(null);
                  setCustomHandOrder(null);
                }}
                style={{
                  width: '100%',
                  padding: '12px',
                  borderRadius: '10px',
                  backgroundColor: '#dc2626',
                  color: '#ffffff',
                  fontSize: '15px',
                  fontWeight: 800,
                  border: 'none',
                  cursor: 'pointer',
                  transition: 'background-color 0.15s ease',
                }}
              >
                Exit to Lobby
              </button>
            </div>
          </div>
        )}

        {/* View 1: Lobby */}
        {!isInGame && (
          <LobbyView
            nickname={profile.nickname || 'Player'}
            onChangeNickname={() => profile.setIsEditing(true)}
            onStartSingleplayer={handleStartSingleplayer}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            waitingRoomState={waitingRoomState}
            onAddBot={() => socketGame.fillWithBots()}
            onStartGame={() => socketGame.startGame()}
            onLeaveRoom={() => socketGame.leaveRoom()}
            errorMessage={socketGame.error}
          />
        )}

        {/* View 2 & 3: Game Table (Singleplayer / Multiplayer) */}
        {isInGame && currentGameState && (
          <div
            role="region"
            aria-label="Mahjong Game Table"
            className={`mahjong-table ${isSpectator ? 'spectator-mode' : ''}`}
            style={{
              flex: 1,
              height: '100%',
              maxHeight: '100%',
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              padding: '6px 10px',
              position: 'relative',
              overflow: 'hidden',
              boxSizing: 'border-box',
            }}
          >
            {/* Top Area: Top Opponent */}
            <div style={{ display: 'flex', justifyContent: 'center', width: '100%', flexShrink: 0 }}>
              {positionedOpponents
                .filter((o) => o.position === 'top')
                .map((o) => (
                  <OpponentView
                    key={o.opponent.seat}
                    opponent={o.opponent}
                    position="top"
                    isCurrentTurn={o.isCurrentTurn}
                    isDealer={o.isDealer}
                    openHand={isSpectator ? currentGameState.openHands?.[o.opponent.seat] : undefined}
                  />
                ))}
            </div>

            {/* Middle Row: Left Opponent, Table Center, Right Opponent */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                width: '100%',
                flex: 1,
                gap: '4px',
                minHeight: 0,
              }}
            >
              {/* Left Opponent */}
              <div
                className="opponent-slot opponent-slot-left"
                style={{ display: 'flex', justifyContent: 'flex-start' }}
              >
                {positionedOpponents
                  .filter((o) => o.position === 'left')
                  .map((o) => (
                    <OpponentView
                      key={o.opponent.seat}
                      opponent={o.opponent}
                      position="left"
                      isCurrentTurn={o.isCurrentTurn}
                      isDealer={o.isDealer}
                      openHand={isSpectator ? currentGameState.openHands?.[o.opponent.seat] : undefined}
                    />
                  ))}
              </div>

              {/* Table Center (Drag to Discard Drop Zone) */}
              <div
                data-testid="table-center-dropzone"
                onDragOver={(e) => {
                  if (!isSpectator && isPlayerTurn) {
                    e.preventDefault();
                    if (e.dataTransfer) {
                      e.dataTransfer.dropEffect = 'move';
                    }
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (isSpectator || !isPlayerTurn) return;
                  const tileId = e.dataTransfer?.getData('text/plain');
                  if (tileId) {
                    handleDiscard(tileId);
                  }
                }}
                style={{ flex: 1, minWidth: 0, display: 'flex', justifyContent: 'center' }}
              >
                <TableCenter
                  tableWind={currentGameState.tableWind}
                  wallCount={currentGameState.wallCount}
                  currentTurnSeat={currentGameState.currentTurnSeat}
                  mySeat={currentGameState.mySeat}
                  turnSecondsLeft={currentGameState.turnSecondsLeft}
                  maxTurnSeconds={currentGameState.maxTurnSeconds}
                  lastDiscard={currentGameState.lastDiscard}
                  lastDiscardSeat={currentGameState.lastDiscardSeat}
                  discards={allDiscards}
                  playerNames={playerNames}
                />
              </div>

              {/* Right Opponent */}
              <div
                className="opponent-slot opponent-slot-right"
                style={{ display: 'flex', justifyContent: 'flex-end' }}
              >
                {positionedOpponents
                  .filter((o) => o.position === 'right')
                  .map((o) => (
                    <OpponentView
                      key={o.opponent.seat}
                      opponent={o.opponent}
                      position="right"
                      isCurrentTurn={o.isCurrentTurn}
                      isDealer={o.isDealer}
                      openHand={isSpectator ? currentGameState.openHands?.[o.opponent.seat] : undefined}
                    />
                  ))}
              </div>
            </div>

            {/* Bottom Area: Spectator Bottom Player OR Action Bar + Hand View */}
            {isSpectator ? (
              <div
                className="spectator-bottom-area"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '4px',
                  width: '100%',
                  flexShrink: 0,
                  position: 'relative',
                }}
              >
                {/* Bottom Seated Player (Seat 0 in Spectator God-Eye Mode) */}
                {positionedOpponents
                  .filter((o) => o.position === 'bottom')
                  .map((o) => (
                    <OpponentView
                      key={o.opponent.seat}
                      opponent={o.opponent}
                      position="bottom"
                      isCurrentTurn={o.isCurrentTurn}
                      isDealer={o.isDealer}
                      openHand={currentGameState.openHands?.[o.opponent.seat]}
                    />
                  ))}

                {/* Floating Spectator Status Banner */}
                <div
                  role="status"
                  aria-label="Spectator Status"
                  className="spectator-banner"
                  data-testid="spectator-banner"
                >
                  👀 Menonton Game (Antrean Masuk: #{currentGameState.spectatorQueuePosition ?? 1})
                </div>
              </div>
            ) : (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '4px',
                  width: '100%',
                  flexShrink: 0,
                }}
              >
                {/* Action Bar: Discard Button, Kongs, Auto-Hu */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    minHeight: '32px',
                  }}
                >
                  {/* Discard Selected Tile Button */}
                  {selectedTile && isPlayerTurn && (
                    <button
                      type="button"
                      onClick={handleDiscardSelected}
                      style={{
                        padding: '6px 16px',
                        borderRadius: '8px',
                        backgroundColor: '#dc2626',
                        color: '#ffffff',
                        fontSize: '13px',
                        fontWeight: 800,
                        border: 'none',
                        boxShadow: '0 4px 10px rgba(220, 38, 38, 0.5)',
                        cursor: 'pointer',
                      }}
                    >
                      🗑️ Discard: {selectedTile.suit} {selectedTile.value}
                    </button>
                  )}

                  {/* Concealed Kong Buttons */}
                  {concealedKongs.map((kongTiles, idx) => (
                    <button
                      key={`ck-${idx}`}
                      type="button"
                      onClick={() => handleDeclareConcealedKong(kongTiles[0])}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '8px',
                        backgroundColor: '#7c3aed',
                        color: '#ffffff',
                        fontSize: '12px',
                        fontWeight: 700,
                        border: 'none',
                        cursor: 'pointer',
                      }}
                    >
                      📦 Concealed Kong ({kongTiles[0].suit} {kongTiles[0].value})
                    </button>
                  ))}

                  {/* Promoted Kong Buttons */}
                  {promotedKongs.map(({ tile }, idx) => (
                    <button
                      key={`pk-${idx}`}
                      type="button"
                      onClick={() => handleDeclarePromotedKong(tile)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '8px',
                        backgroundColor: '#9333ea',
                        color: '#ffffff',
                        fontSize: '12px',
                        fontWeight: 700,
                        border: 'none',
                        cursor: 'pointer',
                      }}
                    >
                      ➕ Promoted Kong ({tile.suit} {tile.value})
                    </button>
                  ))}

                  {/* Auto-Hu Button */}
                  {canAutoHu && (
                    <button
                      type="button"
                      onClick={handleTriggerHu}
                      style={{
                        padding: '8px 22px',
                        borderRadius: '10px',
                        backgroundColor: '#f59e0b',
                        color: '#78350f',
                        fontSize: '15px',
                        fontWeight: 900,
                        border: '2px solid #fbbf24',
                        boxShadow: '0 0 20px rgba(245, 158, 11, 0.8)',
                        cursor: 'pointer',
                        animation: 'pulse-border 1.2s infinite alternate',
                      }}
                    >
                      🀄 HU! (WIN)
                    </button>
                  )}
                </div>

                {/* Hand View */}
                <HandView
                  tiles={displayHand}
                  melds={currentGameState.myMelds || []}
                  selectedTileId={selectedTileId}
                  onSelectTile={handleSelectTile}
                  onDiscardTile={(t) => handleDiscard(t.id)}
                  onReorderTiles={handleReorderTiles}
                  onArrangeHand={() => {
                    playTileClick();
                  }}
                  isPlayerTurn={isPlayerTurn}
                  drawnTileId={
                    isPlayerTurn &&
                    currentGameState.myHand &&
                    currentGameState.myHand.length % 3 === 2
                      ? currentGameState.myHand[currentGameState.myHand.length - 1]?.id
                      : null
                  }
                />
              </div>
            )}

            {/* Floating Claim Overlay */}
            {showClaimOverlay && (
              <ClaimOverlay
                options={currentGameState!.claimOptions!}
                secondsLeft={currentGameState!.claimSecondsLeft}
                maxSeconds={currentGameState!.maxClaimSeconds}
                onAction={handleClaimAction}
              />
            )}

            {/* Round Over Victory Modal */}
            <VictoryModal
              isOpen={Boolean(
                currentGameState.status === 'ROUND_OVER' || currentGameState.roundResult
              )}
              roundResult={currentGameState.roundResult || null}
              onNextRound={handleNextRound}
              onExit={handleLeaveGame}
              playerNames={playerNames}
              winStats={isSingleplayer ? localGame.winStats : {}}
              canNextRound={
                isSingleplayer ||
                (isMultiplayer &&
                  (socketGame.gameState?.hostSeat === socketGame.gameState?.mySeat ||
                    (socketGame.gameState?.isSpectator &&
                      socketGame.gameState?.spectatorQueuePosition === 1)))
              }
              winningHand={
                currentGameState.roundResult?.winnerSeat !== undefined &&
                currentGameState.openHands?.[currentGameState.roundResult.winnerSeat]
                  ? currentGameState.openHands[currentGameState.roundResult.winnerSeat]
                  : currentGameState.roundResult?.winnerSeat === currentGameState.mySeat
                  ? currentGameState.myHand
                  : undefined
              }
            />
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
