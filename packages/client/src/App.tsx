import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  GameMode,
  RoomTempo,
  ClaimActionType,
  Tile,
  Meld,
  PublicTableState,
  PublicPlayerState,
  RoomNotice,
  TurnNudgePayload,
} from '@mahcok/shared';
import { usePlayerProfile } from './hooks/usePlayerProfile.js';
import { useLanguage } from './hooks/useLanguage.js';
import { useBeginnerGuide } from './hooks/useBeginnerGuide.js';
import { useLocalGame } from './hooks/useLocalGame.js';
import { useSocketGame } from './hooks/useSocketGame.js';
import { Language, t } from './i18n/translations.js';
import { analyzeBeginnerHand } from './utils/handGuideAnalyzer.js';
import { NicknameModal } from './components/NicknameModal.js';
import { LobbyView, WaitingRoomState } from './components/LobbyView.js';
import { TableCenter } from './components/TableCenter.js';
import { OpponentView } from './components/OpponentView.js';
import { HandView } from './components/HandView.js';
import { ClaimOverlay } from './components/ClaimOverlay.js';
import { VictoryModal } from './components/VictoryModal.js';
import { TileGuideModal } from './components/TileGuideModal.js';
import { HowToPlayModal } from './components/HowToPlayModal.js';
import { AdminDashboard } from './components/AdminDashboard.js';
import { GinkgoLeavesBackground } from './components/GinkgoLeavesBackground.js';
import {
  UserIcon,
  VolumeIcon,
  VolumeXIcon,
  LogOutIcon,
  TrashIcon,
  BoxIcon,
  PlusIcon,
  MahjongTileIcon,
  BookOpenIcon,
  LightbulbIcon,
  EyeIcon,
  BellIcon,
  MusicIcon,
} from './components/icons.js';
import {
  playTileClick,
  playTileDiscard,
  playDiceRoll,
  playHuVictory,
  playClaimChime,
  playYourTurn,
  isMuted,
  toggleMute,
  getMusicVolume,
  setMusicVolume,
  isMusicMuted,
  toggleMusicMuted,
  startBackgroundMusicIfAllowed,
} from './utils/audio.js';
import { triggerHaptic } from './utils/haptics.js';

export type AppView = 'lobby' | 'singleplayer' | 'multiplayer' | 'admin';

function isAdminPathname(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.pathname.replace(/\/+$/, '') === '/admin';
}

function formatTileHintLabel(tile: Tile, language: Language): string {
  if (tile.suit === 'wind') {
    const windKey =
      tile.value === 'east'
        ? 'wind.east'
        : tile.value === 'south'
          ? 'wind.south'
          : tile.value === 'west'
            ? 'wind.west'
            : 'wind.north';
    return t(language, windKey);
  }
  if (tile.suit === 'dragon') {
    const dragonKey =
      tile.value === 'red'
        ? 'dragon.red'
        : tile.value === 'green'
          ? 'dragon.green'
          : 'dragon.white';
    return t(language, dragonKey);
  }
  const suitName =
    tile.suit === 'tong' ? 'Tong' : tile.suit === 'tiao' ? 'Tiao' : 'Wan';
  return `${suitName} ${tile.value}`;
}

function formatRoomNoticeText(notice: RoomNotice, language: Language): string {
  switch (notice.type) {
    case 'player_joined':
      return t(language, 'notice.playerJoined', { name: notice.nickname });
    case 'player_left':
      return t(language, 'notice.playerLeft', { name: notice.nickname });
    case 'spectator_joined':
      return t(language, 'notice.spectatorJoined', { name: notice.nickname });
    case 'spectator_promoted':
      return t(language, 'notice.spectatorPromoted', { name: notice.nickname });
    case 'player_disconnected':
      return t(language, 'notice.playerDisconnected', { name: notice.nickname });
    case 'player_reconnected':
      return t(language, 'notice.playerReconnected', { name: notice.nickname });
  }
}

export const App: React.FC = () => {
  const profile = usePlayerProfile();
  const { language, setLanguage } = useLanguage();
  const guide = useBeginnerGuide();
  const [activeView, setActiveView] = useState<AppView>(() =>
    isAdminPathname() ? 'admin' : 'lobby'
  );
  const returnToAdminRef = useRef<boolean>(false);
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [customHandOrder, setCustomHandOrder] = useState<Tile[] | null>(null);
  const [audioMuted, setAudioMuted] = useState<boolean>(() => isMuted());
  const [musicVolume, setMusicVolumeState] = useState<number>(() => getMusicVolume());
  const [musicMuted, setMusicMutedState] = useState<boolean>(() => isMusicMuted());
  const [audioMenuOpen, setAudioMenuOpen] = useState<boolean>(false);
  const [howToPlayOpen, setHowToPlayOpen] = useState<boolean>(false);
  const [tileGuideOpen, setTileGuideOpen] = useState<boolean>(false);
  const [spectateModalOpen, setSpectateModalOpen] = useState<boolean>(false);
  const [spectateCodeInput, setSpectateCodeInput] = useState<string>('');
  const [spectateError, setSpectateError] = useState<string | null>(null);
  const [cheatEnabled, setCheatEnabled] = useState<boolean>(false);
  const [cheatModalOpen, setCheatModalOpen] = useState<boolean>(false);
  const [localNudge, setLocalNudge] = useState<TurnNudgePayload | null>(null);
  const [nudgeCooldown, setNudgeCooldown] = useState<boolean>(false);
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 640 : false
  );
  const logoTapCountRef = useRef<number>(0);
  const logoTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioControlRef = useRef<HTMLDivElement | null>(null);
  const localNudgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nudgeCooldownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSoundedNudgeIdRef = useRef<string | null>(null);
  const cheatSyncedRoomRef = useRef<string | null>(null);
  const cheatSyncInFlightRef = useRef<boolean>(false);
  const cheatSyncRequestIdRef = useRef<number>(0);
  const cheatEnabledRef = useRef<boolean>(cheatEnabled);
  cheatEnabledRef.current = cheatEnabled;
  const hasEverConnectedRef = useRef<boolean>(false);

  // Track mobile portrait breakpoint (<= 640px) for tap-to-popup cheat viewer
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      setIsMobileViewport(window.innerWidth <= 640);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Sync /admin route on browser Back/Forward navigation
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      if (isAdminPathname()) {
        setActiveView('admin');
      } else {
        setActiveView((prev) => (prev === 'admin' ? 'lobby' : prev));
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Attempt immediate background music autoplay on mount; fall back to first interaction if blocked
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;
    let listenersAttached = false;

    const removeUnlockListeners = () => {
      if (!listenersAttached) return;
      listenersAttached = false;
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('touchstart', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };

    const handleUnlock = () => {
      removeUnlockListeners();
      void startBackgroundMusicIfAllowed();
    };

    void startBackgroundMusicIfAllowed().then((started) => {
      if (cancelled || started) return;
      listenersAttached = true;
      window.addEventListener('pointerdown', handleUnlock, { passive: true });
      window.addEventListener('touchstart', handleUnlock, { passive: true });
      window.addEventListener('keydown', handleUnlock, { passive: true });
    });

    return () => {
      cancelled = true;
      removeUnlockListeners();
    };
  }, []);

  // Close header audio control popover on outside click or Escape
  useEffect(() => {
    if (!audioMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (audioControlRef.current && !audioControlRef.current.contains(e.target as Node)) {
        setAudioMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAudioMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [audioMenuOpen]);

  // Game hooks
  const localGame = useLocalGame({ nickname: profile.nickname });
  const socketGame = useSocketGame();

  // Watch for socket multiplayer game transitions
  useEffect(() => {
    if (socketGame.gameState) {
      if (
        socketGame.gameState.status === 'PLAYING' ||
        socketGame.gameState.status === 'CLAIM_PHASE' ||
        socketGame.gameState.status === 'ROUND_OVER' ||
        socketGame.gameState.isPureSpectator ||
        socketGame.gameState.isSpectator
      ) {
        if (activeView !== 'multiplayer') {
          setActiveView('multiplayer');
          if (socketGame.gameState.status !== 'WAITING_LOBBY') {
            playDiceRoll();
          }
        }
      }
    }
  }, [socketGame.gameState, activeView]);

  // Determine current active game state and controls
  const isAdminView = activeView === 'admin';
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
  const currentNudge = isMultiplayer ? socketGame.activeNudge : localNudge;

  // Cleanup secret logo tap and nudge timers on unmount
  useEffect(() => {
    return () => {
      if (logoTapTimerRef.current) {
        clearTimeout(logoTapTimerRef.current);
        logoTapTimerRef.current = null;
      }
      if (localNudgeTimerRef.current) {
        clearTimeout(localNudgeTimerRef.current);
        localNudgeTimerRef.current = null;
      }
      if (nudgeCooldownTimerRef.current) {
        clearTimeout(nudgeCooldownTimerRef.current);
        nudgeCooldownTimerRef.current = null;
      }
    };
  }, []);

  // Play sound & optional turn haptic when a turn nudge emote arrives
  useEffect(() => {
    if (!currentNudge || currentNudge.id === lastSoundedNudgeIdRef.current) return;
    lastSoundedNudgeIdRef.current = currentNudge.id;
    if (!isSpectator && currentNudge.targetSeat === currentGameState?.mySeat) {
      playYourTurn();
      triggerHaptic('turn');
    } else {
      playTileClick();
    }
  }, [currentNudge?.id, currentNudge?.targetSeat, isSpectator, currentGameState?.mySeat]);

  // Secret 15-tap logo sequence handler (3s rolling inactivity reset)
  const handleBrandLogoTap = useCallback(() => {
    if (logoTapTimerRef.current) {
      clearTimeout(logoTapTimerRef.current);
    }
    logoTapCountRef.current += 1;
    if (logoTapCountRef.current >= 15) {
      logoTapCountRef.current = 0;
      logoTapTimerRef.current = null;
      setCheatModalOpen(true);
      return;
    }
    logoTapTimerRef.current = setTimeout(() => {
      logoTapCountRef.current = 0;
      logoTapTimerRef.current = null;
    }, 3000);
  }, []);

  // Confirm toggling cheat vision across Singleplayer & Multiplayer
  const handleConfirmCheatToggle = useCallback(() => {
    const next = !cheatEnabled;
    cheatEnabledRef.current = next;
    setCheatEnabled(next);
    setCheatModalOpen(false);
    localGame.setCheatEnabled(next);
    const mpRoomId = !isSingleplayer
      ? (currentGameState?.roomId ?? socketGame.gameState?.roomId)
      : undefined;
    if (mpRoomId) {
      if (next) {
        if (cheatSyncInFlightRef.current) return;
        const reqId = ++cheatSyncRequestIdRef.current;
        cheatSyncInFlightRef.current = true;
        void socketGame.toggleCheatView(true, mpRoomId).then(
          (res) => {
            if (cheatSyncRequestIdRef.current !== reqId) return;
            cheatSyncInFlightRef.current = false;
            if (res?.ok && cheatEnabledRef.current) {
              cheatSyncedRoomRef.current = mpRoomId;
            } else {
              cheatSyncedRoomRef.current = null;
            }
          },
          () => {
            if (cheatSyncRequestIdRef.current !== reqId) return;
            cheatSyncInFlightRef.current = false;
            cheatSyncedRoomRef.current = null;
          }
        );
      } else {
        cheatSyncRequestIdRef.current += 1;
        cheatSyncInFlightRef.current = false;
        cheatSyncedRoomRef.current = null;
        void socketGame.toggleCheatView(false, mpRoomId);
      }
    } else if (!next) {
      cheatSyncRequestIdRef.current += 1;
      cheatSyncInFlightRef.current = false;
      cheatSyncedRoomRef.current = null;
    }
  }, [
    cheatEnabled,
    isSingleplayer,
    currentGameState?.roomId,
    localGame,
    socketGame,
  ]);

  // Automatically sync cheat vision to server when multiplayer room starts or reconnects while cheats are enabled
  useEffect(() => {
    if (socketGame.connected) {
      hasEverConnectedRef.current = true;
    } else {
      cheatSyncedRoomRef.current = null;
      if (hasEverConnectedRef.current) {
        cheatSyncRequestIdRef.current += 1;
        cheatSyncInFlightRef.current = false;
      }
    }

    if (!cheatEnabled || isSingleplayer) {
      cheatSyncedRoomRef.current = null;
      return;
    }

    if (!socketGame.connected && (hasEverConnectedRef.current || !socketGame.socket?.connected)) {
      return;
    }

    const mpState = currentGameState ?? socketGame.gameState;
    if (!mpState?.roomId) {
      cheatSyncedRoomRef.current = null;
      return;
    }

    if (
      (mpState.status === 'PLAYING' || mpState.status === 'CLAIM_PHASE') &&
      !mpState.openHands &&
      !mpState.isSpectator &&
      cheatSyncedRoomRef.current !== mpState.roomId &&
      !cheatSyncInFlightRef.current
    ) {
      const targetRoomId = mpState.roomId;
      const reqId = ++cheatSyncRequestIdRef.current;
      cheatSyncInFlightRef.current = true;
      void socketGame.toggleCheatView(true, targetRoomId).then(
        (res) => {
          if (cheatSyncRequestIdRef.current !== reqId) return;
          cheatSyncInFlightRef.current = false;
          if (res?.ok && cheatEnabledRef.current) {
            cheatSyncedRoomRef.current = targetRoomId;
          } else {
            cheatSyncedRoomRef.current = null;
          }
        },
        () => {
          if (cheatSyncRequestIdRef.current !== reqId) return;
          cheatSyncInFlightRef.current = false;
          cheatSyncedRoomRef.current = null;
        }
      );
    }
  }, [
    cheatEnabled,
    isSingleplayer,
    socketGame.connected,
    socketGame.socket,
    currentGameState,
    socketGame.gameState,
    socketGame.toggleCheatView,
  ]);

  // Trigger turn haptic & your-turn chime on transition to player turn
  const prevIsPlayerTurn = useRef(false);
  useEffect(() => {
    if (isPlayerTurn && !prevIsPlayerTurn.current) {
      triggerHaptic('turn');
      playYourTurn();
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

  // Track game start & new round transitions for beginner guide
  const wasInActiveMatchRef = useRef(false);
  const prevGameStatusRef = useRef<string | null>(null);
  useEffect(() => {
    const status = isInGame ? (currentGameState?.status ?? null) : null;
    if (!isInGame || !status) {
      wasInActiveMatchRef.current = false;
      prevGameStatusRef.current = null;
      return;
    }

    if (!isSpectator && (status === 'PLAYING' || status === 'CLAIM_PHASE')) {
      if (!wasInActiveMatchRef.current) {
        wasInActiveMatchRef.current = true;
        guide.recordGameStarted();
      } else if (prevGameStatusRef.current === 'ROUND_OVER' && status === 'PLAYING') {
        guide.resetRoundHints();
      }
    }

    prevGameStatusRef.current = status;
  }, [
    isInGame,
    isSpectator,
    currentGameState?.status,
    guide.recordGameStarted,
    guide.resetRoundHints,
  ]);

  // Audio Controls (SFX & Background Music)
  const handleToggleAudio = () => {
    const nextMuted = toggleMute();
    setAudioMuted(nextMuted);
  };

  const handleMusicVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const pct = Number(e.target.value);
    const nextVol = Math.max(0, Math.min(1, pct / 100));
    setMusicVolume(nextVol);
    setMusicVolumeState(getMusicVolume());
    setMusicMutedState(isMusicMuted());
    if (nextVol > 0) {
      void startBackgroundMusicIfAllowed();
    }
  };

  const handleToggleMusicMute = () => {
    const nextMuted = toggleMusicMuted();
    setMusicMutedState(nextMuted);
    setMusicVolumeState(getMusicVolume());
    if (!nextMuted) {
      void startBackgroundMusicIfAllowed();
    }
  };

  const allAudioMuted = audioMuted && (musicMuted || musicVolume <= 0);
  const displayedMusicPercent = musicMuted ? 0 : Math.round(musicVolume * 100);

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
      guide.markFirstDiscarded();
      setCustomHandOrder((prev) => (prev ? prev.filter((t) => t.id !== tileId) : null));
      if (isSingleplayer) {
        localGame.discardTile(tileId);
      } else if (isMultiplayer) {
        socketGame.discardTile(tileId);
      }
    },
    [
      isPlayerTurn,
      isSingleplayer,
      isMultiplayer,
      localGame,
      socketGame,
      guide.markFirstDiscarded,
    ]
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
    guide.resetRoundHints();
    if (isSingleplayer) {
      localGame.nextRound();
    } else if (isMultiplayer) {
      socketGame.nextRound();
    }
  }, [isSingleplayer, isMultiplayer, localGame, socketGame, guide.resetRoundHints]);

  // Leave Game / Meja
  const handleLeaveGame = useCallback(() => {
    setCustomHandOrder(null);
    setTileGuideOpen(false);
    if (localNudgeTimerRef.current) {
      clearTimeout(localNudgeTimerRef.current);
      localNudgeTimerRef.current = null;
    }
    setLocalNudge(null);
    if (nudgeCooldownTimerRef.current) {
      clearTimeout(nudgeCooldownTimerRef.current);
      nudgeCooldownTimerRef.current = null;
    }
    setNudgeCooldown(false);
    cheatSyncRequestIdRef.current += 1;
    cheatSyncedRoomRef.current = null;
    cheatSyncInFlightRef.current = false;
    if (isSingleplayer) {
      localGame.resetGame();
    } else if (isMultiplayer) {
      socketGame.leaveRoom();
    }
    setSelectedTileId(null);
    if (returnToAdminRef.current) {
      returnToAdminRef.current = false;
      setActiveView('admin');
      void socketGame.adminRefreshRooms();
      return;
    }
    setActiveView('lobby');
  }, [isSingleplayer, isMultiplayer, localGame, socketGame]);

  const handleAdminWatchRoom = useCallback(
    async (roomId: string) => {
      returnToAdminRef.current = true;
      const res = await socketGame.spectateRoom(roomId, profile.nickname || 'Admin');
      if (res.ok) {
        setActiveView('multiplayer');
      } else {
        returnToAdminRef.current = false;
      }
    },
    [socketGame, profile.nickname]
  );

  const handleBackToLobbyFromAdmin = useCallback(() => {
    returnToAdminRef.current = false;
    setActiveView('lobby');
    if (typeof window !== 'undefined' && window.history?.pushState) {
      window.history.pushState({}, '', '/');
    }
  }, []);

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

  const handleSpectateSubmit = useCallback(
    async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      const cleanCode = spectateCodeInput.trim().toUpperCase();
      if (!cleanCode) return;
      setSpectateError(null);
      const res = await socketGame.spectateRoom(cleanCode, profile.nickname || t(language, 'common.player'));
      if (res.ok) {
        setSpectateModalOpen(false);
        setSpectateCodeInput('');
        setSpectateError(null);
        setActiveView('multiplayer');
      } else if (res.error) {
        setSpectateError(res.error);
      }
    },
    [spectateCodeInput, socketGame, profile.nickname, language]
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
              nickname: profile.nickname || t(language, 'common.you'),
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
  }, [socketGame.gameState, profile.nickname, language]);

  // Compute map of player names and opponent positions for game table
  const playerNames = useMemo(() => {
    const names: Record<number, string> = {};
    if (!currentGameState) return names;

    if (currentGameState.mySeat !== undefined) {
      names[currentGameState.mySeat] = profile.nickname || t(language, 'common.you');
    }

    currentGameState.opponents.forEach((opp) => {
      names[opp.seat] = opp.nickname;
    });

    return names;
  }, [currentGameState, profile.nickname, language]);

  // Turn Nudge Emote handler (Multiplayer & Singleplayer)
  const handleNudgeTurn = useCallback(() => {
    if (nudgeCooldown || !isInGame || !currentGameState) return;
    if (currentGameState.status !== 'PLAYING' && currentGameState.status !== 'CLAIM_PHASE') return;

    setNudgeCooldown(true);
    if (nudgeCooldownTimerRef.current) {
      clearTimeout(nudgeCooldownTimerRef.current);
    }
    nudgeCooldownTimerRef.current = setTimeout(() => {
      nudgeCooldownTimerRef.current = null;
      setNudgeCooldown(false);
    }, 2500);

    if (isMultiplayer) {
      void socketGame.nudgeTurn(currentGameState.roomId);
      return;
    }

    const now = Date.now();
    const targetSeat = currentGameState.currentTurnSeat;
    const targetNickname =
      playerNames[targetSeat] || t(language, 'common.playerNum', { num: targetSeat + 1 });
    const fromNickname = profile.nickname || t(language, 'common.you');

    setLocalNudge({
      id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
      fromNickname,
      targetSeat,
      targetNickname,
      timestamp: now,
    });

    if (localNudgeTimerRef.current) {
      clearTimeout(localNudgeTimerRef.current);
    }
    localNudgeTimerRef.current = setTimeout(() => {
      localNudgeTimerRef.current = null;
      setLocalNudge(null);
    }, 3000);
  }, [
    nudgeCooldown,
    isInGame,
    currentGameState,
    isMultiplayer,
    socketGame,
    playerNames,
    language,
    profile.nickname,
  ]);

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

  const handAnalysis = useMemo(
    () =>
      guide.hintsEnabled && !isSpectator && displayHand.length > 0
        ? analyzeBeginnerHand(displayHand)
        : null,
    [guide.hintsEnabled, isSpectator, displayHand]
  );

  const recommendedDiscardTileId =
    guide.hintsEnabled &&
    guide.showFirstDiscardHint &&
    isPlayerTurn &&
    !isSpectator &&
    currentGameState?.status === 'PLAYING'
      ? (handAnalysis?.recommendedDiscardTile?.id ?? null)
      : null;

  const hintBannerText = useMemo(() => {
    if (
      !guide.hintsEnabled ||
      isSpectator ||
      currentGameState?.status !== 'PLAYING' ||
      !handAnalysis
    ) {
      return null;
    }

    if (recommendedDiscardTileId && handAnalysis.recommendedDiscardTile) {
      const reasonKey =
        handAnalysis.discardReasonKey === 'isolated_honor'
          ? 'hints.reasonIsolatedHonor'
          : handAnalysis.discardReasonKey === 'isolated_terminal'
            ? 'hints.reasonIsolatedTerminal'
            : 'hints.reasonIsolatedTile';
      const tileLabel = formatTileHintLabel(handAnalysis.recommendedDiscardTile, language);
      return `${t(language, reasonKey)} ${t(language, 'hints.discardTip', { tile: tileLabel })}`;
    }

    if (
      handAnalysis.pongs.length > 0 ||
      handAnalysis.chows.length > 0 ||
      handAnalysis.pairs.length > 0
    ) {
      return `${t(language, 'hints.bannerSets', {
        pongs: handAnalysis.pongs.length,
        chows: handAnalysis.chows.length,
        pairs: handAnalysis.pairs.length,
      })} — ${t(language, 'hints.bannerGoal')}`;
    }

    return null;
  }, [
    guide.hintsEnabled,
    isSpectator,
    currentGameState?.status,
    handAnalysis,
    recommendedDiscardTileId,
    language,
  ]);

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
          padding: '0 16px',
          height: '44px',
          minHeight: '44px',
          flexShrink: 0,
          backgroundColor: '#0a1610',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          boxShadow: '0 1px 4px rgba(0,0,0,0.3)',
          position: 'relative',
          zIndex: audioMenuOpen ? 85 : 40,
        }}
      >
        <div
          data-testid="header-brand-logo"
          onClick={handleBrandLogoTap}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            minWidth: 0,
            cursor: 'pointer',
          }}
        >
          <span style={{ color: '#f59e0b', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
            <MahjongTileIcon size={18} />
          </span>
          <div style={{ minWidth: 0 }}>
            <h1
              className="app-header-title"
              style={{
                fontSize: '14px',
                fontWeight: 600,
                letterSpacing: '0.02em',
                color: '#f8fafc',
                margin: 0,
                lineHeight: 1.2,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              <span className="title-full">{t(language, 'header.titleFull')}</span>
              <span className="title-short">{t(language, 'header.titleShort')}</span>
            </h1>
            <span
              style={{
                fontSize: '10px',
                color: '#64748b',
                display: 'block',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {isAdminView
                ? t(language, 'admin.title')
                : isInGame
                ? isSingleplayer
                  ? t(language, 'lobby.singleplayer')
                  : t(language, 'header.room', { roomId: currentGameState?.roomId ?? '' })
                : t(language, 'header.lobby')}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
          {/* Lobby Pure Spectator Eye Button */}
          {!isInGame && !isAdminView && (
            <button
              type="button"
              data-testid="header-spectate-btn"
              onClick={() => {
                setSpectateError(null);
                setSpectateModalOpen(true);
              }}
              aria-label={t(language, 'spectate.headerAria')}
              title={t(language, 'spectate.headerAria')}
              style={{
                padding: '5px 8px',
                borderRadius: '6px',
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: '#e2e8f0',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <EyeIcon size={14} />
            </button>
          )}

          {/* In-Game Turn Nudge Emote Button */}
          {isInGame &&
            (currentGameState?.status === 'PLAYING' ||
              currentGameState?.status === 'CLAIM_PHASE') && (
              <button
                type="button"
                data-testid="turn-nudge-btn"
                onClick={handleNudgeTurn}
                disabled={nudgeCooldown}
                aria-label={t(language, 'nudge.buttonAria')}
                title={t(language, 'nudge.buttonTitle')}
                style={{
                  padding: '5px 8px',
                  borderRadius: '6px',
                  backgroundColor: nudgeCooldown
                    ? 'rgba(255, 255, 255, 0.03)'
                    : 'rgba(245, 158, 11, 0.12)',
                  border: nudgeCooldown
                    ? '1px solid rgba(255, 255, 255, 0.08)'
                    : '1px solid rgba(245, 158, 11, 0.35)',
                  color: nudgeCooldown ? '#64748b' : '#f59e0b',
                  cursor: nudgeCooldown ? 'not-allowed' : 'pointer',
                  opacity: nudgeCooldown ? 0.55 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'opacity 0.15s ease, background-color 0.15s ease',
                }}
              >
                <BellIcon size={14} />
              </button>
            )}

          {/* In-Game Hints Toggle Button (SVG-only, zero text) */}
          {isInGame && (
            <button
              type="button"
              data-testid="header-hints-toggle"
              onClick={guide.toggleHints}
              aria-label={t(language, 'header.hintsToggleAria')}
              aria-pressed={guide.hintsEnabled}
              title={t(language, 'header.hintsToggleAria')}
              style={{
                padding: '5px 8px',
                borderRadius: '6px',
                backgroundColor: guide.hintsEnabled
                  ? 'rgba(245, 158, 11, 0.14)'
                  : 'rgba(255, 255, 255, 0.05)',
                border: guide.hintsEnabled
                  ? '1px solid rgba(245, 158, 11, 0.4)'
                  : '1px solid rgba(255, 255, 255, 0.1)',
                color: guide.hintsEnabled ? '#f59e0b' : '#64748b',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <LightbulbIcon size={14} />
            </button>
          )}

          {/* In-Game Tile Reference Guide Button */}
          {isInGame && (
            <button
              type="button"
              data-testid="header-tile-guide-btn"
              onClick={() => setTileGuideOpen(true)}
              aria-label={t(language, 'header.tileGuideAria')}
              title={t(language, 'header.tileGuideAria')}
              style={{
                padding: '5px 8px',
                borderRadius: '6px',
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: '#e2e8f0',
                fontSize: '11px',
                fontWeight: 500,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <BookOpenIcon size={14} />
            </button>
          )}

          {/* Audio & Volume Control Popover Trigger */}
          <div ref={audioControlRef} style={{ position: 'relative' }}>
            <button
              type="button"
              data-testid="header-audio-btn"
              onClick={() => setAudioMenuOpen((prev) => !prev)}
              aria-expanded={audioMenuOpen}
              aria-haspopup="dialog"
              aria-label={t(language, allAudioMuted ? 'header.audioOffAria' : 'header.audioOnAria')}
              title={t(language, 'audio.title')}
              style={{
                padding: '5px 9px',
                borderRadius: '6px',
                backgroundColor: audioMenuOpen
                  ? 'rgba(245, 158, 11, 0.14)'
                  : 'rgba(255, 255, 255, 0.05)',
                border: audioMenuOpen
                  ? '1px solid rgba(245, 158, 11, 0.4)'
                  : '1px solid rgba(255, 255, 255, 0.1)',
                color: allAudioMuted ? '#94a3b8' : audioMenuOpen ? '#f59e0b' : '#e2e8f0',
                fontSize: '11px',
                fontWeight: 500,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              {allAudioMuted ? <VolumeXIcon size={13} /> : <VolumeIcon size={13} />}
              <span className="header-audio-text">
                {t(language, allAudioMuted ? 'header.audioOff' : 'header.audioOn')}
              </span>
            </button>

            {audioMenuOpen && (
              <div
                data-testid="audio-control-popover"
                role="dialog"
                aria-label={t(language, 'audio.title')}
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  right: 0,
                  width: '220px',
                  zIndex: 85,
                  backgroundColor: '#112018',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  borderRadius: '10px',
                  boxShadow: '0 12px 28px rgba(0, 0, 0, 0.5)',
                  padding: '12px',
                  color: '#f8fafc',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div
                  style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    letterSpacing: '0.02em',
                    color: '#cbd5e1',
                    paddingBottom: '6px',
                    borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                  }}
                >
                  {t(language, 'audio.title')}
                </div>

                {/* Music Volume Row */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '6px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '12px',
                        fontWeight: 500,
                        color: '#e2e8f0',
                      }}
                    >
                      <MusicIcon size={14} color={musicMuted || musicVolume <= 0 ? '#64748b' : '#f59e0b'} />
                      <span>{t(language, 'audio.musicLabel')}</span>
                    </div>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 500,
                        color: '#94a3b8',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {displayedMusicPercent}%
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={displayedMusicPercent}
                      data-testid="music-volume-slider"
                      aria-label={t(language, 'audio.musicLabel')}
                      onChange={handleMusicVolumeChange}
                      style={{
                        flex: 1,
                        accentColor: '#f59e0b',
                        cursor: 'pointer',
                        margin: 0,
                      }}
                    />
                    <button
                      type="button"
                      data-testid="music-mute-toggle"
                      aria-pressed={!musicMuted && musicVolume > 0}
                      aria-label={`${t(language, 'audio.musicLabel')}: ${t(language, musicMuted || musicVolume <= 0 ? 'audio.off' : 'audio.on')}`}
                      onClick={handleToggleMusicMute}
                      style={{
                        padding: '3px 8px',
                        borderRadius: '6px',
                        backgroundColor:
                          !musicMuted && musicVolume > 0
                            ? 'rgba(245, 158, 11, 0.16)'
                            : 'rgba(255, 255, 255, 0.06)',
                        border:
                          !musicMuted && musicVolume > 0
                            ? '1px solid rgba(245, 158, 11, 0.4)'
                            : '1px solid rgba(255, 255, 255, 0.12)',
                        color: !musicMuted && musicVolume > 0 ? '#fbbf24' : '#94a3b8',
                        fontSize: '11px',
                        fontWeight: 500,
                        cursor: 'pointer',
                        minWidth: '38px',
                      }}
                    >
                      {t(language, musicMuted || musicVolume <= 0 ? 'audio.off' : 'audio.on')}
                    </button>
                  </div>
                </div>

                {/* SFX Row */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    paddingTop: '8px',
                    borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '12px',
                      fontWeight: 500,
                      color: '#e2e8f0',
                    }}
                  >
                    {audioMuted ? (
                      <VolumeXIcon size={14} color="#64748b" />
                    ) : (
                      <VolumeIcon size={14} color="#f59e0b" />
                    )}
                    <span>{t(language, 'audio.sfxLabel')}</span>
                  </div>
                  <button
                    type="button"
                    data-testid="sfx-mute-toggle"
                    aria-pressed={!audioMuted}
                    onClick={handleToggleAudio}
                    style={{
                      padding: '3px 8px',
                      borderRadius: '6px',
                      backgroundColor: !audioMuted
                        ? 'rgba(245, 158, 11, 0.16)'
                        : 'rgba(255, 255, 255, 0.06)',
                      border: !audioMuted
                        ? '1px solid rgba(245, 158, 11, 0.4)'
                        : '1px solid rgba(255, 255, 255, 0.12)',
                      color: !audioMuted ? '#fbbf24' : '#94a3b8',
                      fontSize: '11px',
                      fontWeight: 500,
                      cursor: 'pointer',
                      minWidth: '38px',
                    }}
                  >
                    {t(language, audioMuted ? 'audio.off' : 'audio.on')}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Nickname / Change Name Button */}
          {profile.hasProfile && !isAdminView && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <button
                type="button"
                onClick={() => profile.setIsEditing(true)}
                title={t(language, 'header.changeNicknameTitle')}
                style={{
                  padding: '5px 9px',
                  borderRadius: '6px',
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: '#e2e8f0',
                  fontSize: '11px',
                  fontWeight: 500,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  maxWidth: '120px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                <UserIcon size={12} color="#94a3b8" />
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
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '5px 10px',
                borderRadius: '6px',
                backgroundColor: 'rgba(220, 38, 38, 0.15)',
                border: '1px solid rgba(220, 38, 38, 0.35)',
                color: '#fca5a5',
                fontSize: '11px',
                fontWeight: 500,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                transition: 'background 0.15s ease',
              }}
            >
              <LogOutIcon size={12} />
              <span>
                {returnToAdminRef.current
                  ? t(language, 'admin.returnToAdmin')
                  : t(language, 'header.leaveTable')}
              </span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main
        style={{
          position: 'relative',
          flex: 1,
          minHeight: 0,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {(activeView === 'lobby' || activeView === 'admin') && (
          <GinkgoLeavesBackground variant="lobby" />
        )}
        {/* Onboarding / Change Nickname Modal */}
        <NicknameModal
          isOpen={
            (profile.isEditing || !profile.hasProfile) &&
            activeView !== 'admin' &&
            !returnToAdminRef.current
          }
          initialNickname={profile.nickname}
          isInitial={!profile.hasProfile}
          language={language}
          onLanguageChange={setLanguage}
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
            aria-label={t(language, 'hostLeft.dialogLabel')}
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
                width: '100%',
                maxWidth: '380px',
                backgroundColor: '#112018',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                borderRadius: '12px',
                boxShadow: '0 16px 32px rgba(0, 0, 0, 0.5)',
                padding: '24px',
                color: '#f8fafc',
                textAlign: 'center',
              }}
            >
              <div style={{ marginBottom: '16px' }}>
                <span style={{ display: 'inline-flex', color: '#f87171', marginBottom: '8px' }}>
                  <LogOutIcon size={28} />
                </span>
                <h2 style={{ fontSize: '16px', fontWeight: 600, margin: '8px 0 4px 0', color: '#f8fafc' }}>
                  {t(language, 'hostLeft.message')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  socketGame.leaveRoom();
                  if (returnToAdminRef.current) {
                    returnToAdminRef.current = false;
                    setActiveView('admin');
                    void socketGame.adminRefreshRooms();
                  } else {
                    setActiveView('lobby');
                  }
                  setSelectedTileId(null);
                  setCustomHandOrder(null);
                }}
                style={{
                  width: '100%',
                  padding: '10px',
                  borderRadius: '8px',
                  backgroundColor: '#b91c1c',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 500,
                  border: 'none',
                  cursor: 'pointer',
                  transition: 'background 0.15s ease',
                }}
              >
                {t(language, 'hostLeft.exitButton')}
              </button>
            </div>
          </div>
        )}

        {/* How to Play & In-Game Tile Guide Modals */}
        <HowToPlayModal
          isOpen={howToPlayOpen}
          onClose={() => setHowToPlayOpen(false)}
          language={language}
        />

        <TileGuideModal
          isOpen={tileGuideOpen}
          onClose={() => setTileGuideOpen(false)}
          language={language}
          mode={currentGameState?.mode}
        />

        {/* Spectate Room Modal (Watch Only) */}
        {spectateModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t(language, 'spectate.modalTitle')}
            data-testid="spectate-room-modal"
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.65)',
              backdropFilter: 'blur(4px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 105,
              padding: '16px',
            }}
          >
            <form
              onSubmit={handleSpectateSubmit}
              style={{
                width: '100%',
                maxWidth: '360px',
                backgroundColor: '#112018',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                borderRadius: '12px',
                boxShadow: '0 16px 32px rgba(0, 0, 0, 0.5)',
                padding: '22px',
                color: '#f8fafc',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                <EyeIcon size={18} color="#f59e0b" />
                <h2 style={{ fontSize: '16px', fontWeight: 600, margin: 0, color: '#f8fafc' }}>
                  {t(language, 'spectate.modalTitle')}
                </h2>
              </div>
              <p
                style={{
                  fontSize: '12px',
                  fontWeight: 400,
                  color: '#94a3b8',
                  margin: '0 0 14px 0',
                  lineHeight: 1.45,
                }}
              >
                {t(language, 'spectate.modalDesc')}
              </p>

              <label
                htmlFor="spectate-room-code-input"
                style={{
                  display: 'block',
                  fontSize: '11px',
                  fontWeight: 500,
                  color: '#cbd5e1',
                  marginBottom: '6px',
                }}
              >
                {t(language, 'spectate.codeLabel')}
              </label>
              <input
                id="spectate-room-code-input"
                type="text"
                value={spectateCodeInput}
                onChange={(e) => {
                  setSpectateCodeInput(e.target.value.toUpperCase());
                  if (spectateError) setSpectateError(null);
                }}
                placeholder={t(language, 'spectate.codePlaceholder')}
                autoFocus
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                  color: '#f8fafc',
                  fontSize: '13px',
                  fontWeight: 500,
                  letterSpacing: '0.06em',
                  outline: 'none',
                  marginBottom: spectateError ? '8px' : '16px',
                }}
              />

              {spectateError && (
                <div
                  role="alert"
                  style={{
                    fontSize: '12px',
                    fontWeight: 400,
                    color: '#fca5a5',
                    marginBottom: '14px',
                  }}
                >
                  {spectateError}
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => {
                    setSpectateModalOpen(false);
                    setSpectateError(null);
                  }}
                  style={{
                    flex: 1,
                    padding: '9px 14px',
                    borderRadius: '8px',
                    backgroundColor: 'rgba(255, 255, 255, 0.08)',
                    border: '1px solid rgba(255, 255, 255, 0.14)',
                    color: '#e2e8f0',
                    fontSize: '13px',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  {t(language, 'common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={!spectateCodeInput.trim()}
                  style={{
                    flex: 1,
                    padding: '9px 14px',
                    borderRadius: '8px',
                    backgroundColor: spectateCodeInput.trim() ? '#d97706' : 'rgba(217, 119, 6, 0.35)',
                    border: '1px solid rgba(245, 158, 11, 0.6)',
                    color: '#ffffff',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: spectateCodeInput.trim() ? 'pointer' : 'not-allowed',
                  }}
                >
                  {t(language, 'spectate.watchBtn')}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Secret Cheat Confirmation Modal */}
        {cheatModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t(language, 'cheat.dialogLabel')}
            data-testid="cheat-confirm-modal"
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.65)',
              backdropFilter: 'blur(4px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 110,
              padding: '16px',
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: '340px',
                backgroundColor: '#112018',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                borderRadius: '12px',
                boxShadow: '0 16px 32px rgba(0, 0, 0, 0.5)',
                padding: '24px',
                color: '#f8fafc',
                textAlign: 'center',
              }}
            >
              <div style={{ marginBottom: '18px' }}>
                <span style={{ display: 'inline-flex', color: '#f59e0b', marginBottom: '10px' }}>
                  <EyeIcon size={24} color="#f59e0b" />
                </span>
                <h2
                  style={{
                    fontSize: '16px',
                    fontWeight: 600,
                    margin: 0,
                    color: '#f8fafc',
                  }}
                >
                  {cheatEnabled
                    ? t(language, 'cheat.deactivatePrompt')
                    : t(language, 'cheat.activatePrompt')}
                </h2>
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setCheatModalOpen(false)}
                  style={{
                    flex: 1,
                    padding: '10px 14px',
                    borderRadius: '8px',
                    backgroundColor: 'rgba(255, 255, 255, 0.08)',
                    border: '1px solid rgba(255, 255, 255, 0.14)',
                    color: '#e2e8f0',
                    fontSize: '13px',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  {t(language, 'common.no')}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCheatToggle}
                  style={{
                    flex: 1,
                    padding: '10px 14px',
                    borderRadius: '8px',
                    backgroundColor: '#d97706',
                    border: '1px solid #f59e0b',
                    color: '#ffffff',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {t(language, 'common.yes')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* View 1: Lobby */}
        {activeView === 'lobby' && (
          <LobbyView
            nickname={profile.nickname || t(language, 'common.player')}
            onChangeNickname={() => profile.setIsEditing(true)}
            onStartSingleplayer={handleStartSingleplayer}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            waitingRoomState={waitingRoomState}
            onAddBot={() => socketGame.fillWithBots()}
            onStartGame={() => socketGame.startGame()}
            onLeaveRoom={() => socketGame.leaveRoom()}
            onOpenHowToPlay={() => setHowToPlayOpen(true)}
            onLogoTap={handleBrandLogoTap}
            hintsEnabled={guide.hintsEnabled}
            onToggleHints={guide.toggleHints}
            errorMessage={socketGame.error}
            language={language}
          />
        )}

        {/* View 4: Admin Lobby Monitor */}
        {activeView === 'admin' && (
          <AdminDashboard
            isAuthenticated={socketGame.adminAuthenticated}
            rooms={socketGame.adminRooms}
            connected={socketGame.connected}
            language={language}
            onLogin={socketGame.adminLogin}
            onLogout={socketGame.adminLogout}
            onRefresh={socketGame.adminRefreshRooms}
            onWatchRoom={handleAdminWatchRoom}
            onBackToLobby={handleBackToLobbyFromAdmin}
          />
        )}

        {/* View 2 & 3: Game Table (Singleplayer / Multiplayer) */}
        {isInGame && currentGameState && (
          <div
            role="region"
            aria-label={t(language, 'game.tableLabel')}
            className={`mahjong-table ${isSpectator ? 'spectator-mode' : ''} ${cheatEnabled && !isSpectator && !isMobileViewport ? 'table-cheat-open-hands' : ''}`.trim()}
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
            <GinkgoLeavesBackground variant="table" />

            {/* Floating Turn Nudge Callout Toast */}
            {currentNudge && (
              <div
                data-testid="turn-nudge-toast"
                role="status"
                aria-live="polite"
                style={{
                  position: 'fixed',
                  top: '54px',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  zIndex: 76,
                  pointerEvents: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '6px 14px',
                  borderRadius: '999px',
                  backgroundColor: '#112018',
                  border: '1px solid rgba(245, 158, 11, 0.45)',
                  color: '#fef3c7',
                  fontSize: '12px',
                  fontWeight: 500,
                  lineHeight: 1.3,
                  boxShadow: '0 6px 18px rgba(0, 0, 0, 0.45)',
                  whiteSpace: 'nowrap',
                  maxWidth: 'calc(100vw - 24px)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                <BellIcon size={14} color="#f59e0b" style={{ flexShrink: 0 }} />
                <span>
                  {!isSpectator && currentNudge.targetSeat === currentGameState?.mySeat
                    ? t(language, 'nudge.toastYourTurn', { from: currentNudge.fromNickname })
                    : t(language, 'nudge.toastMessage', {
                        from: currentNudge.fromNickname,
                        target: currentNudge.targetNickname,
                      })}
                </span>
              </div>
            )}

            {/* Top-Right Compact Room Activity Notices */}
            {isMultiplayer && socketGame.notices.length > 0 && (
              <div
                data-testid="room-notices-stack"
                aria-live="polite"
                style={{
                  position: 'fixed',
                  top: '52px',
                  right: '10px',
                  zIndex: 75,
                  pointerEvents: 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-end',
                  gap: '6px',
                }}
              >
                {socketGame.notices.map((notice) => (
                  <div
                    key={notice.id}
                    data-testid={`room-notice-${notice.type}`}
                    style={{
                      fontSize: '11px',
                      fontWeight: 500,
                      lineHeight: 1.3,
                      padding: '4px 10px',
                      borderRadius: '999px',
                      backgroundColor: '#112018',
                      border: '1px solid rgba(255, 255, 255, 0.14)',
                      color: '#e2e8f0',
                      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.35)',
                      whiteSpace: 'nowrap',
                      maxWidth: '260px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {formatRoomNoticeText(notice, language)}
                  </div>
                ))}
              </div>
            )}

            {/* Top Area: Top Opponent */}
            <div style={{ position: 'relative', display: 'flex', justifyContent: 'center', width: '100%', flexShrink: 0 }}>
              {positionedOpponents
                .filter((o) => o.position === 'top')
                .map((o) => (
                  <OpponentView
                    key={o.opponent.seat}
                    opponent={o.opponent}
                    position="top"
                    isCurrentTurn={o.isCurrentTurn}
                    isDealer={o.isDealer}
                    isNudged={Boolean(currentNudge && currentNudge.targetSeat === o.opponent.seat)}
                    openHand={
                      isSpectator || cheatEnabled
                        ? currentGameState.openHands?.[o.opponent.seat]
                        : undefined
                    }
                    cheatPeekMode={cheatEnabled && !isSpectator && isMobileViewport}
                    allowPeekPopup={cheatEnabled && !isSpectator}
                    language={language}
                  />
                ))}
            </div>

            {/* Middle Row: Left Opponent, Table Center, Right Opponent */}
            <div
              className="table-middle-row"
              style={{
                position: 'relative',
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
                      isNudged={Boolean(currentNudge && currentNudge.targetSeat === o.opponent.seat)}
                      openHand={
                        isSpectator || cheatEnabled
                          ? currentGameState.openHands?.[o.opponent.seat]
                          : undefined
                      }
                      cheatPeekMode={cheatEnabled && !isSpectator && isMobileViewport}
                      allowPeekPopup={cheatEnabled && !isSpectator}
                      language={language}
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
                  language={language}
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
                      isNudged={Boolean(currentNudge && currentNudge.targetSeat === o.opponent.seat)}
                      openHand={
                        isSpectator || cheatEnabled
                          ? currentGameState.openHands?.[o.opponent.seat]
                          : undefined
                      }
                      cheatPeekMode={cheatEnabled && !isSpectator && isMobileViewport}
                      allowPeekPopup={cheatEnabled && !isSpectator}
                      language={language}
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
                      isNudged={Boolean(currentNudge && currentNudge.targetSeat === o.opponent.seat)}
                      openHand={currentGameState.openHands?.[o.opponent.seat]}
                      language={language}
                    />
                  ))}

                {/* Floating Spectator Status Banner */}
                <div
                  role="status"
                  aria-label={t(language, 'spectator.ariaLabel')}
                  className="spectator-banner"
                  data-testid="spectator-banner"
                >
                  {currentGameState.isPureSpectator
                    ? t(language, 'spectate.watchOnlyBanner')
                    : t(language, 'spectator.banner', {
                        position: currentGameState.spectatorQueuePosition ?? 1,
                      })}
                </div>
              </div>
            ) : (
              <div
                style={{
                  position: 'relative',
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
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 14px',
                        borderRadius: '6px',
                        backgroundColor: '#b91c1c',
                        color: '#ffffff',
                        fontSize: '12px',
                        fontWeight: 500,
                        border: 'none',
                        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.3)',
                        cursor: 'pointer',
                        transition: 'background 0.15s ease',
                      }}
                    >
                      <TrashIcon size={13} />
                      <span>
                        {t(language, 'game.discardTile', {
                          suit: selectedTile.suit,
                          value: selectedTile.value,
                        })}
                      </span>
                    </button>
                  )}

                  {/* Concealed Kong Buttons */}
                  {concealedKongs.map((kongTiles, idx) => (
                    <button
                      key={`ck-${idx}`}
                      type="button"
                      onClick={() => handleDeclareConcealedKong(kongTiles[0])}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '6px 12px',
                        borderRadius: '6px',
                        backgroundColor: 'rgba(124, 58, 237, 0.2)',
                        border: '1px solid rgba(124, 58, 237, 0.4)',
                        color: '#e9d5ff',
                        fontSize: '12px',
                        fontWeight: 500,
                        cursor: 'pointer',
                        transition: 'background 0.15s ease',
                      }}
                    >
                      <BoxIcon size={13} />
                      <span>
                        {t(language, 'game.concealedKong', {
                          suit: kongTiles[0].suit,
                          value: kongTiles[0].value,
                        })}
                      </span>
                    </button>
                  ))}

                  {/* Promoted Kong Buttons */}
                  {promotedKongs.map(({ tile }, idx) => (
                    <button
                      key={`pk-${idx}`}
                      type="button"
                      onClick={() => handleDeclarePromotedKong(tile)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '6px 12px',
                        borderRadius: '6px',
                        backgroundColor: 'rgba(147, 51, 234, 0.2)',
                        border: '1px solid rgba(147, 51, 234, 0.4)',
                        color: '#f3e8ff',
                        fontSize: '12px',
                        fontWeight: 500,
                        cursor: 'pointer',
                        transition: 'background 0.15s ease',
                      }}
                    >
                      <PlusIcon size={13} />
                      <span>
                        {t(language, 'game.promotedKong', {
                          suit: tile.suit,
                          value: tile.value,
                        })}
                      </span>
                    </button>
                  ))}

                  {/* Auto-Hu Button */}
                  {canAutoHu && (
                    <button
                      type="button"
                      onClick={handleTriggerHu}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '7px 18px',
                        borderRadius: '6px',
                        backgroundColor: '#d97706',
                        color: '#ffffff',
                        fontSize: '13px',
                        fontWeight: 600,
                        border: '1px solid #f59e0b',
                        boxShadow: '0 2px 6px rgba(0, 0, 0, 0.3)',
                        cursor: 'pointer',
                        transition: 'background 0.15s ease',
                      }}
                    >
                      <MahjongTileIcon size={15} />
                      <span>{t(language, 'game.huWin')}</span>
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
                    guide.markArranged();
                  }}
                  isPlayerTurn={isPlayerTurn}
                  drawnTileId={
                    isPlayerTurn &&
                    currentGameState.myHand &&
                    currentGameState.myHand.length % 3 === 2
                      ? currentGameState.myHand[currentGameState.myHand.length - 1]?.id
                      : null
                  }
                  showArrangeHint={guide.showArrangeHint && currentGameState.status === 'PLAYING'}
                  recommendedDiscardTileId={recommendedDiscardTileId}
                  hintBannerText={hintBannerText}
                  language={language}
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
                showHints={guide.hintsEnabled}
                language={language}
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
              language={language}
              canNextRound={
                isSingleplayer ||
                (isMultiplayer &&
                  ((socketGame.gameState?.mySeat !== undefined &&
                    socketGame.gameState?.hostSeat === socketGame.gameState?.mySeat) ||
                    (socketGame.gameState?.isSpectator &&
                      !socketGame.gameState?.isPureSpectator &&
                      socketGame.gameState?.spectatorQueuePosition === 1)))
              }
              winningHand={
                currentGameState.roundResult?.winningHand ??
                (currentGameState.roundResult?.winnerSeat !== undefined &&
                currentGameState.openHands?.[currentGameState.roundResult.winnerSeat]
                  ? currentGameState.openHands[currentGameState.roundResult.winnerSeat]
                  : currentGameState.roundResult?.winnerSeat === currentGameState.mySeat
                  ? currentGameState.myHand
                  : undefined)
              }
            />
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
