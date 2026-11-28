import { useState, useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  GameMode,
  RoomTempo,
  ClaimActionType,
  Tile,
  Meld,
  PublicTableState,
  ClaimOptions,
  RoundResult,
  findConcealedKongs,
  findPromotedKongs,
  checkAutoHu,
} from '@mahcok/shared';

export interface SocketGameOptions {
  url?: string;
  autoConnect?: boolean;
}

export interface DeclareKongOptions {
  tileSample?: Tile;
  tileId?: string;
  roomId?: string;
}

export interface UseSocketGameReturn {
  socket: Socket | null;
  connected: boolean;
  gameState: PublicTableState | null;
  error: string | null;
  hostLeft: boolean;
  isPlayerTurn: boolean;
  canAutoHu: boolean;
  concealedKongs: Tile[][];
  promotedKongs: { tile: Tile; meld: Meld }[];
  isSpectator: boolean;
  spectatorQueuePosition: number | null;
  openHands: Record<number, Tile[]> | null;
  createRoom: (
    mode?: GameMode,
    nickname?: string,
    tempo?: RoomTempo
  ) => Promise<{ ok: boolean; roomId?: string; error?: string }>;
  joinRoom: (
    roomId: string,
    nickname?: string
  ) => Promise<{ ok: boolean; roomId?: string; error?: string }>;
  fillWithBots: (roomId?: string) => Promise<{ ok: boolean; error?: string }>;
  startGame: (roomId?: string) => Promise<{ ok: boolean; error?: string }>;
  discardTile: (tileId: string, roomId?: string) => Promise<{ ok: boolean; error?: string }>;
  claimAction: (
    action: ClaimActionType,
    tiles?: Tile[],
    roomId?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  declareKong: (
    type: 'concealed' | 'promoted',
    options?: DeclareKongOptions
  ) => Promise<{ ok: boolean; error?: string }>;
  nextRound: (roomId?: string) => Promise<{ ok: boolean; error?: string }>;
  toggleCheatView: (
    enabled: boolean,
    roomId?: string
  ) => Promise<{ ok: boolean; enabled?: boolean; error?: string }>;
  leaveRoom: () => void;
  clearError: () => void;
}

export function useSocketGame(options: SocketGameOptions = {}): UseSocketGameReturn {
  const { url, autoConnect = true } = options;
  const socketRef = useRef<Socket | null>(null);

  const [connected, setConnected] = useState<boolean>(false);
  const [gameState, setGameState] = useState<PublicTableState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hostLeft, setHostLeft] = useState<boolean>(false);

  const hasLeftRef = useRef<boolean>(false);

  // Keep ref to gameState to read current roomId without stale closure
  const gameStateRef = useRef<PublicTableState | null>(null);
  gameStateRef.current = gameState;

  useEffect(() => {
    const envUrl =
      typeof import.meta !== 'undefined' && import.meta.env?.VITE_SOCKET_URL
        ? import.meta.env.VITE_SOCKET_URL.trim()
        : undefined;
    const targetUrl =
      url ||
      envUrl ||
      (typeof window !== 'undefined' && window.location.port === '5173'
        ? `http://${window.location.hostname}:3001`
        : undefined);
    const socket = targetUrl ? io(targetUrl, { autoConnect }) : io({ autoConnect });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      setError(null);
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('connect_error', (err: any) => {
      setError(err?.message || 'Connection error');
    });

    socket.on('ROOM_STATE', (state: PublicTableState) => {
      if (hasLeftRef.current) return;
      setGameState(state);
    });

    socket.on('CLAIM_PROMPT', (data: { claimOptions?: ClaimOptions } & any) => {
      if (hasLeftRef.current) return;
      setGameState((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          status: 'CLAIM_PHASE',
          claimOptions: data?.claimOptions ?? (data as ClaimOptions),
        };
      });
    });

    socket.on('ROUND_OVER', (data: { roundResult?: RoundResult } & any) => {
      if (hasLeftRef.current) return;
      setGameState((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          status: 'ROUND_OVER',
          roundResult: data?.roundResult ?? (data as RoundResult),
        };
      });
    });

    socket.on('HOST_LEFT', (_data?: { message?: string }) => {
      if (hasLeftRef.current) return;
      hasLeftRef.current = true;
      setGameState(null);
      setHostLeft(true);
    });

    socket.on('ERROR', (data: { message?: string }) => {
      setError(data?.message || 'Unknown server error');
    });

    if (autoConnect && !socket.connected) {
      socket.connect();
    }

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('connect_error');
      socket.off('ROOM_STATE');
      socket.off('CLAIM_PROMPT');
      socket.off('ROUND_OVER');
      socket.off('HOST_LEFT');
      socket.off('ERROR');
      socket.disconnect();
    };
  }, [url, autoConnect]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const createRoom = useCallback(
    (
      mode: GameMode = '4P',
      nickname: string = 'Host',
      tempo: RoomTempo = 'casual'
    ): Promise<{ ok: boolean; roomId?: string; error?: string }> => {
      return new Promise((resolve) => {
        const socket = socketRef.current;
        if (!socket) {
          resolve({ ok: false, error: 'Socket not connected' });
          return;
        }

        hasLeftRef.current = false;
        gameStateRef.current = null;
        setGameState(null);
        setHostLeft(false);

        socket.emit('CREATE_ROOM', { mode, nickname, tempo }, (res: { ok: boolean; roomId?: string; error?: string }) => {
          if (!res?.ok && res?.error) {
            setError(res.error);
          }
          resolve(res || { ok: false });
        });
      });
    },
    []
  );

  const joinRoom = useCallback(
    (roomId: string, nickname: string = 'Player'): Promise<{ ok: boolean; roomId?: string; error?: string }> => {
      return new Promise((resolve) => {
        const socket = socketRef.current;
        if (!socket) {
          resolve({ ok: false, error: 'Socket not connected' });
          return;
        }

        hasLeftRef.current = false;
        gameStateRef.current = null;
        setGameState(null);
        setHostLeft(false);

        socket.emit('JOIN_ROOM', { roomId: roomId.trim().toUpperCase(), nickname }, (res: { ok: boolean; roomId?: string; error?: string }) => {
          if (!res?.ok && res?.error) {
            setError(res.error);
          }
          resolve(res || { ok: false });
        });
      });
    },
    []
  );

  const fillWithBots = useCallback((targetRoomId?: string): Promise<{ ok: boolean; error?: string }> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      const roomId = targetRoomId || gameStateRef.current?.roomId;
      if (!socket || !roomId) {
        resolve({ ok: false, error: 'Missing socket or roomId' });
        return;
      }

      socket.emit('FILL_BOTS', { roomId }, (res: { ok: boolean; error?: string }) => {
        if (!res?.ok && res?.error) {
          setError(res.error);
        }
        resolve(res || { ok: false });
      });
    });
  }, []);

  const startGame = useCallback((targetRoomId?: string): Promise<{ ok: boolean; error?: string }> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      const roomId = targetRoomId || gameStateRef.current?.roomId;
      if (!socket || !roomId) {
        resolve({ ok: false, error: 'Missing socket or roomId' });
        return;
      }

      socket.emit('START_GAME', { roomId }, (res: { ok: boolean; error?: string }) => {
        if (!res?.ok && res?.error) {
          setError(res.error);
        }
        resolve(res || { ok: false });
      });
    });
  }, []);

  const discardTile = useCallback((tileId: string, targetRoomId?: string): Promise<{ ok: boolean; error?: string }> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      const roomId = targetRoomId || gameStateRef.current?.roomId;
      if (!socket || !roomId) {
        resolve({ ok: false, error: 'Missing socket or roomId' });
        return;
      }

      socket.emit('DISCARD_TILE', { roomId, tileId }, (res: { ok: boolean; error?: string }) => {
        if (!res?.ok && res?.error) {
          setError(res.error);
        }
        resolve(res || { ok: false });
      });
    });
  }, []);

  const claimAction = useCallback(
    (action: ClaimActionType, tiles?: Tile[], targetRoomId?: string): Promise<{ ok: boolean; error?: string }> => {
      return new Promise((resolve) => {
        const socket = socketRef.current;
        const roomId = targetRoomId || gameStateRef.current?.roomId;
        if (!socket || !roomId) {
          resolve({ ok: false, error: 'Missing socket or roomId' });
          return;
        }

        socket.emit('CLAIM_ACTION', { roomId, action, tiles }, (res: { ok: boolean; error?: string }) => {
          if (!res?.ok && res?.error) {
            setError(res.error);
          }
          resolve(res || { ok: false });
        });
      });
    },
    []
  );

  const declareKong = useCallback(
    (type: 'concealed' | 'promoted', options?: DeclareKongOptions): Promise<{ ok: boolean; error?: string }> => {
      return new Promise((resolve) => {
        const socket = socketRef.current;
        const roomId = options?.roomId || gameStateRef.current?.roomId;
        if (!socket || !roomId) {
          resolve({ ok: false, error: 'Missing socket or roomId' });
          return;
        }

        socket.emit(
          'DECLARE_KONG',
          {
            roomId,
            type,
            tileSample: options?.tileSample,
            tileId: options?.tileId,
          },
          (res: { ok: boolean; error?: string }) => {
            if (!res?.ok && res?.error) {
              setError(res.error);
            }
            resolve(res || { ok: false });
          }
        );
      });
    },
    []
  );

  const nextRound = useCallback((targetRoomId?: string): Promise<{ ok: boolean; error?: string }> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      const roomId = targetRoomId || gameStateRef.current?.roomId;
      if (!socket || !roomId) {
        resolve({ ok: false, error: 'Missing socket or roomId' });
        return;
      }

      socket.emit('NEXT_ROUND', { roomId }, (res: { ok: boolean; error?: string }) => {
        if (!res?.ok && res?.error) {
          setError(res.error);
        }
        resolve(res || { ok: false });
      });
    });
  }, []);

  const toggleCheatView = useCallback(
    (
      enabled: boolean,
      targetRoomId?: string
    ): Promise<{ ok: boolean; enabled?: boolean; error?: string }> => {
      return new Promise((resolve) => {
        const socket = socketRef.current;
        const roomId = targetRoomId || gameStateRef.current?.roomId;
        if (!socket || !roomId) {
          resolve({ ok: false, error: 'Missing socket or roomId' });
          return;
        }

        socket.emit(
          'TOGGLE_CHEAT_VIEW',
          { roomId, enabled },
          (res: { ok: boolean; enabled?: boolean; error?: string }) => {
            if (!res?.ok && res?.error) {
              setError(res.error);
            }
            resolve(res || { ok: false });
          }
        );
      });
    },
    []
  );

  const leaveRoom = useCallback(() => {
    const socket = socketRef.current;
    const roomId = gameStateRef.current?.roomId;
    gameStateRef.current = null;
    setGameState(null);
    setError(null);
    setHostLeft(false);
    hasLeftRef.current = true;
    if (socket) {
      socket.emit('LEAVE_ROOM', roomId ? { roomId } : {}, () => {});
    }
  }, []);

  const isPlayerTurn = Boolean(
    gameState &&
      gameState.mySeat !== undefined &&
      gameState.currentTurnSeat === gameState.mySeat &&
      gameState.status === 'PLAYING'
  );

  const myHand = gameState?.myHand || [];
  const myMelds: Meld[] = (gameState as any)?.myMelds || [];

  const canAutoHu = Boolean(
    (isPlayerTurn &&
      myHand.length > 0 &&
      checkAutoHu(myHand, myMelds, myHand[myHand.length - 1], true)) ||
      (gameState?.status === 'CLAIM_PHASE' &&
        (gameState.claimOptions?.canHu ||
          (gameState.lastDiscard && checkAutoHu(myHand, myMelds, gameState.lastDiscard, false))))
  );

  const concealedKongs = isPlayerTurn ? findConcealedKongs(myHand) : [];
  const promotedKongs = isPlayerTurn ? findPromotedKongs(myHand, myMelds) : [];

  const isSpectator = Boolean(gameState?.isSpectator);
  const spectatorQueuePosition = gameState?.spectatorQueuePosition ?? null;
  const openHands = gameState?.openHands ?? null;

  return {
    socket: socketRef.current,
    connected,
    gameState,
    error,
    hostLeft,
    isPlayerTurn,
    canAutoHu,
    concealedKongs,
    promotedKongs,
    isSpectator,
    spectatorQueuePosition,
    openHands,
    createRoom,
    joinRoom,
    fillWithBots,
    startGame,
    discardTile,
    claimAction,
    declareKong,
    nextRound,
    toggleCheatView,
    leaveRoom,
    clearError,
  };
}
