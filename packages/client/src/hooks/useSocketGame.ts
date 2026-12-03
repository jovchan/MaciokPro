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
  RoomNotice,
  TurnNudgePayload,
  AdminRoomSummary,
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
  notices: RoomNotice[];
  activeNudge: TurnNudgePayload | null;
  adminAuthenticated: boolean;
  adminRooms: AdminRoomSummary[];
  createRoom: (
    mode?: GameMode,
    nickname?: string,
    tempo?: RoomTempo
  ) => Promise<{ ok: boolean; roomId?: string; error?: string }>;
  joinRoom: (
    roomId: string,
    nickname?: string
  ) => Promise<{ ok: boolean; roomId?: string; error?: string }>;
  spectateRoom: (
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
  nudgeTurn: (roomId?: string) => Promise<{ ok: boolean; error?: string; cooldownMs?: number }>;
  adminLogin: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  adminLogout: () => Promise<void>;
  adminRefreshRooms: () => Promise<{ ok: boolean; error?: string }>;
  leaveRoom: () => void;
  clearError: () => void;
}

export const CLIENT_ID_STORAGE_KEY = 'maciok_client_id';
export const ADMIN_SESSION_STORAGE_KEY = 'maciok_admin_session';

function readStoredAdminCreds(): { username: string; password: string } | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      const raw = window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed.username === 'string' &&
        typeof parsed.password === 'string'
      ) {
        return { username: parsed.username, password: parsed.password };
      }
    }
  } catch {
    // Ignore storage parse/access errors
  }
  return null;
}

function writeStoredAdminCreds(creds: { username: string; password: string } | null): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      if (creds) {
        window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(creds));
      } else {
        window.sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
      }
    }
  } catch {
    // Ignore storage access errors
  }
}

export function getOrCreateClientId(): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const existing = window.localStorage.getItem(CLIENT_ID_STORAGE_KEY);
      if (existing && existing.trim()) {
        return existing.trim();
      }
    }
  } catch {
    // Ignore storage access errors
  }

  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `mc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(CLIENT_ID_STORAGE_KEY, generated);
    }
  } catch {
    // Ignore storage write errors
  }

  return generated;
}

export function useSocketGame(options: SocketGameOptions = {}): UseSocketGameReturn {
  const { url, autoConnect = true } = options;
  const socketRef = useRef<Socket | null>(null);

  const [connected, setConnected] = useState<boolean>(false);
  const [gameState, setGameState] = useState<PublicTableState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hostLeft, setHostLeft] = useState<boolean>(false);
  const [notices, setNotices] = useState<RoomNotice[]>([]);
  const [activeNudge, setActiveNudge] = useState<TurnNudgePayload | null>(null);
  const [adminAuthenticated, setAdminAuthenticated] = useState<boolean>(false);
  const [adminRooms, setAdminRooms] = useState<AdminRoomSummary[]>([]);

  const hasLeftRef = useRef<boolean>(false);
  const clientIdRef = useRef<string | null>(null);
  if (!clientIdRef.current) {
    clientIdRef.current = getOrCreateClientId();
  }
  const activeSessionRef = useRef<{ roomId: string; nickname: string } | null>(null);
  const adminCredsRef = useRef<{ username: string; password: string } | null>(null);
  const adminCredsInitializedRef = useRef<boolean>(false);
  if (!adminCredsInitializedRef.current) {
    adminCredsInitializedRef.current = true;
    adminCredsRef.current = readStoredAdminCreds();
  }
  const adminAuthenticatedRef = useRef<boolean>(false);
  adminAuthenticatedRef.current = adminAuthenticated;
  const noticeTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const nudgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearAllNotices = useCallback(() => {
    for (const timer of noticeTimersRef.current.values()) {
      clearTimeout(timer);
    }
    noticeTimersRef.current.clear();
    setNotices([]);
  }, []);

  const clearActiveNudge = useCallback(() => {
    if (nudgeTimerRef.current) {
      clearTimeout(nudgeTimerRef.current);
      nudgeTimerRef.current = null;
    }
    setActiveNudge(null);
  }, []);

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

    const reauthenticateAdminIfNeeded = () => {
      const creds = adminCredsRef.current;
      if (!creds) return;
      socket.emit(
        'ADMIN_LOGIN',
        { username: creds.username, password: creds.password },
        (res?: { ok: boolean; rooms?: AdminRoomSummary[]; error?: string }) => {
          if (!adminCredsRef.current) return;
          if (res?.ok) {
            adminAuthenticatedRef.current = true;
            setAdminAuthenticated(true);
            setAdminRooms(Array.isArray(res.rooms) ? res.rooms : []);
          } else if (res && !res.ok) {
            adminCredsRef.current = null;
            adminAuthenticatedRef.current = false;
            writeStoredAdminCreds(null);
            setAdminAuthenticated(false);
            setAdminRooms([]);
          }
        }
      );
    };

    socket.on('connect', () => {
      setConnected(true);
      setError(null);
      const session = activeSessionRef.current;
      if (session && !hasLeftRef.current) {
        socket.emit(
          'REJOIN_ROOM',
          {
            roomId: session.roomId,
            clientId: clientIdRef.current,
            nickname: session.nickname,
          },
          (res?: { ok: boolean; roomId?: string; isSpectator?: boolean; error?: string }) => {
            if (res && !res.ok && res.error) {
              activeSessionRef.current = null;
            }
          }
        );
      }
      reauthenticateAdminIfNeeded();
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
      activeSessionRef.current = null;
      clearAllNotices();
      clearActiveNudge();
      setGameState(null);
      setHostLeft(true);
    });

    socket.on('ROOM_NOTICE', (notice: RoomNotice) => {
      if (hasLeftRef.current || !notice?.id) return;
      setNotices((prev) => {
        const next = [...prev.filter((n) => n.id !== notice.id), notice];
        if (next.length > 3) {
          const evicted = next.slice(0, next.length - 3);
          for (const old of evicted) {
            const oldTimer = noticeTimersRef.current.get(old.id);
            if (oldTimer) {
              clearTimeout(oldTimer);
              noticeTimersRef.current.delete(old.id);
            }
          }
          return next.slice(-3);
        }
        return next;
      });

      const existingTimer = noticeTimersRef.current.get(notice.id);
      if (existingTimer) {
        clearTimeout(existingTimer);
      }
      const timer = setTimeout(() => {
        noticeTimersRef.current.delete(notice.id);
        setNotices((prev) => prev.filter((n) => n.id !== notice.id));
      }, 3500);
      noticeTimersRef.current.set(notice.id, timer);
    });

    socket.on('TURN_NUDGE', (payload: TurnNudgePayload) => {
      if (hasLeftRef.current || !payload?.id) return;
      setActiveNudge(payload);
      if (nudgeTimerRef.current) {
        clearTimeout(nudgeTimerRef.current);
      }
      nudgeTimerRef.current = setTimeout(() => {
        nudgeTimerRef.current = null;
        setActiveNudge(null);
      }, 3000);
    });

    socket.on('ADMIN_ROOMS_UPDATE', (rooms: AdminRoomSummary[]) => {
      if (!adminAuthenticatedRef.current && !adminCredsRef.current) return;
      if (Array.isArray(rooms)) {
        setAdminRooms(rooms);
      }
    });

    socket.on('ERROR', (data: { message?: string }) => {
      setError(data?.message || 'Unknown server error');
    });

    const handleVisibilityChange = () => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible' &&
        ((activeSessionRef.current && !hasLeftRef.current) || adminCredsRef.current) &&
        socketRef.current &&
        !socketRef.current.connected
      ) {
        socketRef.current.connect();
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    if (autoConnect && !socket.connected) {
      socket.connect();
    } else if (socket.connected) {
      reauthenticateAdminIfNeeded();
    }

    return () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      socket.off('connect');
      socket.off('disconnect');
      socket.off('connect_error');
      socket.off('ROOM_STATE');
      socket.off('CLAIM_PROMPT');
      socket.off('ROUND_OVER');
      socket.off('HOST_LEFT');
      socket.off('ROOM_NOTICE');
      socket.off('TURN_NUDGE');
      socket.off('ADMIN_ROOMS_UPDATE');
      socket.off('ERROR');
      for (const timer of noticeTimersRef.current.values()) {
        clearTimeout(timer);
      }
      noticeTimersRef.current.clear();
      if (nudgeTimerRef.current) {
        clearTimeout(nudgeTimerRef.current);
        nudgeTimerRef.current = null;
      }
      socket.disconnect();
    };
  }, [url, autoConnect, clearAllNotices, clearActiveNudge]);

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
        activeSessionRef.current = null;
        gameStateRef.current = null;
        setGameState(null);
        setHostLeft(false);
        clearAllNotices();
        clearActiveNudge();

        socket.emit(
          'CREATE_ROOM',
          { mode, nickname, tempo, clientId: clientIdRef.current },
          (res: { ok: boolean; roomId?: string; error?: string }) => {
            if (res?.ok && res?.roomId && !hasLeftRef.current) {
              activeSessionRef.current = { roomId: res.roomId, nickname };
            } else if (!res?.ok && res?.error) {
              setError(res.error);
            }
            resolve(res || { ok: false });
          }
        );
      });
    },
    [clearAllNotices, clearActiveNudge]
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
        activeSessionRef.current = null;
        gameStateRef.current = null;
        setGameState(null);
        setHostLeft(false);
        clearAllNotices();
        clearActiveNudge();

        const normalizedRoomId = roomId.trim().toUpperCase();
        socket.emit(
          'JOIN_ROOM',
          { roomId: normalizedRoomId, nickname, clientId: clientIdRef.current },
          (res: { ok: boolean; roomId?: string; error?: string }) => {
            if (res?.ok && !hasLeftRef.current) {
              activeSessionRef.current = { roomId: res.roomId || normalizedRoomId, nickname };
            } else if (!res?.ok && res?.error) {
              setError(res.error);
            }
            resolve(res || { ok: false });
          }
        );
      });
    },
    [clearAllNotices, clearActiveNudge]
  );

  const spectateRoom = useCallback(
    (
      roomId: string,
      nickname: string = 'Spectator'
    ): Promise<{ ok: boolean; roomId?: string; error?: string }> => {
      return new Promise((resolve) => {
        const socket = socketRef.current;
        if (!socket) {
          resolve({ ok: false, error: 'Socket not connected' });
          return;
        }

        hasLeftRef.current = false;
        activeSessionRef.current = null;
        gameStateRef.current = null;
        setGameState(null);
        setHostLeft(false);
        clearAllNotices();
        clearActiveNudge();

        const normalizedRoomId = roomId.trim().toUpperCase();
        socket.emit(
          'JOIN_ROOM',
          { roomId: normalizedRoomId, nickname, asSpectator: true, clientId: clientIdRef.current },
          (res: { ok: boolean; roomId?: string; error?: string }) => {
            if (res?.ok && !hasLeftRef.current) {
              activeSessionRef.current = { roomId: res.roomId || normalizedRoomId, nickname };
            } else if (!res?.ok && res?.error) {
              setError(res.error);
            }
            resolve(res || { ok: false });
          }
        );
      });
    },
    [clearAllNotices, clearActiveNudge]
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

  const nudgeTurn = useCallback(
    (targetRoomId?: string): Promise<{ ok: boolean; error?: string; cooldownMs?: number }> => {
      return new Promise((resolve) => {
        const socket = socketRef.current;
        const roomId = targetRoomId || gameStateRef.current?.roomId;
        if (!socket || !roomId) {
          resolve({ ok: false, error: 'Missing socket or roomId' });
          return;
        }

        socket.emit(
          'NUDGE_TURN',
          { roomId },
          (res: { ok: boolean; error?: string; cooldownMs?: number }) => {
            resolve(res || { ok: false });
          }
        );
      });
    },
    []
  );

  const adminLogin = useCallback(
    (username: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      return new Promise((resolve) => {
        const socket = socketRef.current;
        if (!socket) {
          resolve({ ok: false, error: 'Socket not connected' });
          return;
        }

        socket.emit(
          'ADMIN_LOGIN',
          { username, password },
          (res?: { ok: boolean; rooms?: AdminRoomSummary[]; error?: string }) => {
            if (res?.ok) {
              const creds = { username, password };
              adminCredsRef.current = creds;
              adminAuthenticatedRef.current = true;
              writeStoredAdminCreds(creds);
              setAdminAuthenticated(true);
              setAdminRooms(Array.isArray(res.rooms) ? res.rooms : []);
              resolve({ ok: true });
            } else {
              resolve({ ok: false, error: res?.error || 'Invalid username or password' });
            }
          }
        );
      });
    },
    []
  );

  const adminLogout = useCallback((): Promise<void> => {
    return new Promise((resolve) => {
      adminCredsRef.current = null;
      adminAuthenticatedRef.current = false;
      writeStoredAdminCreds(null);
      setAdminAuthenticated(false);
      setAdminRooms([]);

      const socket = socketRef.current;
      if (!socket) {
        resolve();
        return;
      }

      socket.emit('ADMIN_LOGOUT', {}, () => {
        resolve();
      });
    });
  }, []);

  const adminRefreshRooms = useCallback((): Promise<{ ok: boolean; error?: string }> => {
    return new Promise((resolve) => {
      const socket = socketRef.current;
      if (!socket) {
        resolve({ ok: false, error: 'Socket not connected' });
        return;
      }

      socket.emit(
        'ADMIN_GET_ROOMS',
        {},
        (res?: { ok: boolean; rooms?: AdminRoomSummary[]; error?: string }) => {
          if (res?.ok) {
            if (adminCredsRef.current) {
              setAdminRooms(Array.isArray(res.rooms) ? res.rooms : []);
            }
            resolve({ ok: true });
          } else {
            resolve({ ok: false, error: res?.error || 'Unauthorized' });
          }
        }
      );
    });
  }, []);

  const leaveRoom = useCallback(() => {
    const socket = socketRef.current;
    const roomId = gameStateRef.current?.roomId;
    activeSessionRef.current = null;
    gameStateRef.current = null;
    setGameState(null);
    setError(null);
    setHostLeft(false);
    clearAllNotices();
    clearActiveNudge();
    hasLeftRef.current = true;
    if (socket) {
      socket.emit('LEAVE_ROOM', roomId ? { roomId } : {}, () => {});
    }
  }, [clearAllNotices, clearActiveNudge]);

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
    notices,
    activeNudge,
    adminAuthenticated,
    adminRooms,
    createRoom,
    joinRoom,
    spectateRoom,
    fillWithBots,
    startGame,
    discardTile,
    claimAction,
    declareKong,
    nextRound,
    toggleCheatView,
    nudgeTurn,
    adminLogin,
    adminLogout,
    adminRefreshRooms,
    leaveRoom,
    clearError,
  };
}
