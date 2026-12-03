// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useSocketGame, getOrCreateClientId } from '../src/hooks/useSocketGame';

// Mock socket.io-client
const mockSocket = {
  id: 'socket-123',
  connected: false,
  on: vi.fn(),
  off: vi.fn(),
  emit: vi.fn(),
  disconnect: vi.fn(),
  connect: vi.fn(),
};

vi.mock('socket.io-client', () => {
  return {
    io: vi.fn(() => mockSocket),
  };
});

describe('useSocketGame Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    mockSocket.connected = false;
  });

  it('initializes with default disconnected state', () => {
    const { result } = renderHook(() => useSocketGame({ autoConnect: false }));
    expect(result.current.connected).toBe(false);
    expect(result.current.gameState).toBeNull();
    expect(result.current.error).toBeNull();
  });

  it('subscribes to socket events on mount and unregisters on unmount', () => {
    const { unmount } = renderHook(() => useSocketGame({ autoConnect: true }));
    const registeredEvents = mockSocket.on.mock.calls.map((c) => c[0]);

    expect(registeredEvents).toContain('connect');
    expect(registeredEvents).toContain('disconnect');
    expect(registeredEvents).toContain('ROOM_STATE');
    expect(registeredEvents).toContain('CLAIM_PROMPT');
    expect(registeredEvents).toContain('ROUND_OVER');
    expect(registeredEvents).toContain('ERROR');

    unmount();
    expect(mockSocket.disconnect).toHaveBeenCalled();
  });

  it('updates gameState when ROOM_STATE is received', () => {
    const { result } = renderHook(() => useSocketGame({ autoConnect: true }));

    const roomStateHandler = mockSocket.on.mock.calls.find((c) => c[0] === 'ROOM_STATE')?.[1];
    expect(roomStateHandler).toBeDefined();

    const mockState = {
      roomId: 'ABCDE',
      mode: '4P',
      status: 'PLAYING',
      dealerSeat: 0,
      currentTurnSeat: 0,
      tableWind: 'east',
      wallCount: 84,
      lastDiscard: null,
      lastDiscardSeat: null,
      mySeat: 0,
      myHand: [],
      opponents: [],
    };

    act(() => {
      roomStateHandler(mockState);
    });

    expect(result.current.gameState).toEqual(mockState);
    expect(result.current.isPlayerTurn).toBe(true);
    expect(result.current.concealedKongs).toEqual([]);
    expect(result.current.promotedKongs).toEqual([]);
  });

  it('handles CLAIM_PROMPT and ROUND_OVER events', () => {
    const { result } = renderHook(() => useSocketGame({ autoConnect: true }));

    const roomStateHandler = mockSocket.on.mock.calls.find((c) => c[0] === 'ROOM_STATE')?.[1];
    act(() => {
      roomStateHandler({
        roomId: 'ABCDE',
        mode: '4P',
        status: 'PLAYING',
        dealerSeat: 0,
        currentTurnSeat: 0,
        tableWind: 'east',
        wallCount: 84,
        lastDiscard: null,
        lastDiscardSeat: null,
        mySeat: 0,
        myHand: [],
        opponents: [],
      });
    });

    const claimPromptHandler = mockSocket.on.mock.calls.find((c) => c[0] === 'CLAIM_PROMPT')?.[1];
    act(() => {
      claimPromptHandler({
        canPong: true,
        canKong: false,
        canChow: false,
        validChows: [],
      });
    });

    expect(result.current.gameState?.status).toBe('CLAIM_PHASE');
    expect(result.current.gameState?.claimOptions?.canPong).toBe(true);

    const roundOverHandler = mockSocket.on.mock.calls.find((c) => c[0] === 'ROUND_OVER')?.[1];
    act(() => {
      roundOverHandler({ isDraw: true });
    });

    expect(result.current.gameState?.status).toBe('ROUND_OVER');
    expect(result.current.gameState?.roundResult?.isDraw).toBe(true);
  });

  it('updates error and allows clearError', () => {
    const { result } = renderHook(() => useSocketGame({ autoConnect: true }));

    const errorHandler = mockSocket.on.mock.calls.find((c) => c[0] === 'ERROR')?.[1];
    expect(errorHandler).toBeDefined();

    act(() => {
      errorHandler({ message: 'Room not found' });
    });

    expect(result.current.error).toBe('Room not found');

    act(() => {
      result.current.clearError();
    });
    expect(result.current.error).toBeNull();
  });

  it('emits CREATE_ROOM and JOIN_ROOM and returns responses', async () => {
    const { result } = renderHook(() => useSocketGame({ autoConnect: true }));

    mockSocket.emit.mockImplementation((event, data, callback) => {
      if (event === 'CREATE_ROOM') {
        callback({ ok: true, roomId: 'ROOM1' });
      } else if (event === 'JOIN_ROOM') {
        callback({ ok: true, roomId: 'ROOM2' });
      }
    });

    let resCreate: any;
    await act(async () => {
      resCreate = await result.current.createRoom('4P', 'Tester');
    });

    expect(mockSocket.emit).toHaveBeenCalledWith(
      'CREATE_ROOM',
      { mode: '4P', nickname: 'Tester', tempo: 'casual', clientId: expect.any(String) },
      expect.any(Function)
    );
    expect(resCreate).toEqual({ ok: true, roomId: 'ROOM1' });

    let resCreateFast: any;
    await act(async () => {
      resCreateFast = await result.current.createRoom('3P', 'FastHost', 'fast');
    });

    expect(mockSocket.emit).toHaveBeenCalledWith(
      'CREATE_ROOM',
      { mode: '3P', nickname: 'FastHost', tempo: 'fast', clientId: expect.any(String) },
      expect.any(Function)
    );
    expect(resCreateFast).toEqual({ ok: true, roomId: 'ROOM1' });

    let resJoin: any;
    await act(async () => {
      resJoin = await result.current.joinRoom('room2', 'Tester2');
    });

    expect(mockSocket.emit).toHaveBeenCalledWith(
      'JOIN_ROOM',
      { roomId: 'ROOM2', nickname: 'Tester2', clientId: expect.any(String) },
      expect.any(Function)
    );
    expect(resJoin).toEqual({ ok: true, roomId: 'ROOM2' });
  });

  it('emits FILL_BOTS, START_GAME, DISCARD_TILE, CLAIM_ACTION, DECLARE_KONG, NEXT_ROUND', async () => {
    const { result } = renderHook(() => useSocketGame({ autoConnect: true }));

    // Set gameState with roomId
    const roomStateHandler = mockSocket.on.mock.calls.find((c) => c[0] === 'ROOM_STATE')?.[1];
    act(() => {
      roomStateHandler({
        roomId: 'ROOM1',
        mode: '4P',
        status: 'PLAYING',
        dealerSeat: 0,
        currentTurnSeat: 0,
        tableWind: 'east',
        wallCount: 84,
        lastDiscard: null,
        lastDiscardSeat: null,
        opponents: [],
      });
    });

    mockSocket.emit.mockImplementation((_event, _data, callback) => {
      if (typeof callback === 'function') {
        callback({ ok: true });
      }
    });

    await act(async () => {
      await result.current.fillWithBots();
      await result.current.startGame();
      await result.current.discardTile('tong-1-0');
      await result.current.claimAction('pong');
      await result.current.declareKong('concealed');
      await result.current.nextRound();
    });

    expect(mockSocket.emit).toHaveBeenCalledWith('FILL_BOTS', { roomId: 'ROOM1' }, expect.any(Function));
    expect(mockSocket.emit).toHaveBeenCalledWith('START_GAME', { roomId: 'ROOM1' }, expect.any(Function));
    expect(mockSocket.emit).toHaveBeenCalledWith(
      'DISCARD_TILE',
      { roomId: 'ROOM1', tileId: 'tong-1-0' },
      expect.any(Function)
    );
    expect(mockSocket.emit).toHaveBeenCalledWith(
      'CLAIM_ACTION',
      { roomId: 'ROOM1', action: 'pong', tiles: undefined },
      expect.any(Function)
    );
    expect(mockSocket.emit).toHaveBeenCalledWith(
      'DECLARE_KONG',
      { roomId: 'ROOM1', type: 'concealed', tileSample: undefined, tileId: undefined },
      expect.any(Function)
    );
    expect(mockSocket.emit).toHaveBeenCalledWith('NEXT_ROUND', { roomId: 'ROOM1' }, expect.any(Function));
  });

  it('resets gameState and emits LEAVE_ROOM on leaveRoom()', () => {
    const { result } = renderHook(() => useSocketGame({ autoConnect: true }));
    const roomStateHandler = mockSocket.on.mock.calls.find((c) => c[0] === 'ROOM_STATE')?.[1];
    act(() => {
      roomStateHandler({ roomId: 'ROOM123', status: 'WAITING_LOBBY' });
    });
    expect(result.current.gameState?.roomId).toBe('ROOM123');

    act(() => {
      result.current.leaveRoom();
    });
    expect(result.current.gameState).toBeNull();
    expect(mockSocket.emit).toHaveBeenCalledWith('LEAVE_ROOM', { roomId: 'ROOM123' }, expect.any(Function));
  });

  it('handles HOST_LEFT event by setting hostLeft: true and clearing gameState', () => {
    const { result } = renderHook(() => useSocketGame({ autoConnect: true }));
    const roomStateHandler = mockSocket.on.mock.calls.find((c) => c[0] === 'ROOM_STATE')?.[1];
    act(() => {
      roomStateHandler({ roomId: 'ROOM123', status: 'PLAYING' });
    });
    expect(result.current.gameState).not.toBeNull();
    expect(result.current.hostLeft).toBe(false);

    const hostLeftHandler = mockSocket.on.mock.calls.find((c) => c[0] === 'HOST_LEFT')?.[1];
    expect(hostLeftHandler).toBeDefined();

    act(() => {
      hostLeftHandler({ message: 'Host has left the table. The game session has ended.' });
    });

    expect(result.current.hostLeft).toBe(true);
    expect(result.current.gameState).toBeNull();
  });

  it('ignores stale ROOM_STATE after leaveRoom() has been called', () => {
    const { result } = renderHook(() => useSocketGame({ autoConnect: true }));
    const roomStateHandler = mockSocket.on.mock.calls.find((c) => c[0] === 'ROOM_STATE')?.[1];
    act(() => {
      roomStateHandler({ roomId: 'ROOM123', status: 'PLAYING' });
    });
    expect(result.current.gameState).not.toBeNull();

    act(() => {
      result.current.leaveRoom();
    });
    expect(result.current.gameState).toBeNull();

    // Stale ROOM_STATE arriving after leaveRoom
    act(() => {
      roomStateHandler({ roomId: 'ROOM123', status: 'PLAYING' });
    });

    // Must remain null
    expect(result.current.gameState).toBeNull();
  });

  it('resets gameStateRef immediately on leaveRoom and prevents stale startGame', async () => {
    const { result } = renderHook(() => useSocketGame({ autoConnect: true }));
    const roomStateHandler = mockSocket.on.mock.calls.find((c) => c[0] === 'ROOM_STATE')?.[1];

    act(() => {
      roomStateHandler({ roomId: 'ROOM123', status: 'PLAYING' });
    });
    expect(result.current.gameState?.roomId).toBe('ROOM123');

    act(() => {
      result.current.leaveRoom();
    });
    expect(result.current.gameState).toBeNull();

    // Trying to startGame without a roomId rejects immediately with an error
    let startRes: any;
    await act(async () => {
      startRes = await result.current.startGame();
    });
    expect(startRes).toEqual({ ok: false, error: 'Missing socket or roomId' });
    expect(mockSocket.emit).not.toHaveBeenCalledWith('START_GAME', expect.anything(), expect.anything());

    // Creating a fresh room resets hasLeftRef and gameState
    mockSocket.emit.mockImplementation((event, data, callback) => {
      if (event === 'CREATE_ROOM') {
        callback({ ok: true, roomId: 'ROOM999' });
      }
    });

    let createRes: any;
    await act(async () => {
      createRes = await result.current.createRoom('4P', 'HostPlayer');
    });
    expect(createRes).toEqual({ ok: true, roomId: 'ROOM999' });
    expect(mockSocket.emit).toHaveBeenCalledWith(
      'CREATE_ROOM',
      { mode: '4P', nickname: 'HostPlayer', tempo: 'casual', clientId: expect.any(String) },
      expect.any(Function)
    );

    // New ROOM_STATE for ROOM999 is accepted
    act(() => {
      roomStateHandler({ roomId: 'ROOM999', status: 'WAITING_LOBBY' });
    });
    expect(result.current.gameState?.roomId).toBe('ROOM999');
  });

  it('exposes isSpectator, spectatorQueuePosition, and openHands derived from gameState', () => {
    const { result } = renderHook(() => useSocketGame({ autoConnect: true }));

    // Initially null / false
    expect(result.current.isSpectator).toBe(false);
    expect(result.current.spectatorQueuePosition).toBeNull();
    expect(result.current.openHands).toBeNull();

    const roomStateHandler = mockSocket.on.mock.calls.find((c) => c[0] === 'ROOM_STATE')?.[1];

    // Spectator state
    const mockSpectatorState = {
      roomId: 'SPEC1',
      mode: '4P',
      status: 'PLAYING',
      dealerSeat: 0,
      currentTurnSeat: 0,
      tableWind: 'east',
      wallCount: 84,
      lastDiscard: null,
      lastDiscardSeat: null,
      myHand: [],
      opponents: [],
      isSpectator: true,
      spectatorQueuePosition: 2,
      openHands: {
        0: [{ id: 'tong-1-0', suit: 'tong', value: 1, index: 0 }],
        1: [{ id: 'tiao-2-0', suit: 'tiao', value: 2, index: 0 }],
      },
    };

    act(() => {
      roomStateHandler(mockSpectatorState);
    });

    expect(result.current.isSpectator).toBe(true);
    expect(result.current.spectatorQueuePosition).toBe(2);
    expect(result.current.openHands).toEqual(mockSpectatorState.openHands);

    // Active player state
    const mockPlayerState = {
      roomId: 'SPEC1',
      mode: '4P',
      status: 'PLAYING',
      dealerSeat: 0,
      currentTurnSeat: 0,
      tableWind: 'east',
      wallCount: 84,
      lastDiscard: null,
      lastDiscardSeat: null,
      mySeat: 0,
      myHand: [{ id: 'tong-1-0', suit: 'tong', value: 1, index: 0 }],
      opponents: [],
      isSpectator: false,
    };

    act(() => {
      roomStateHandler(mockPlayerState);
    });

    expect(result.current.isSpectator).toBe(false);
    expect(result.current.spectatorQueuePosition).toBeNull();
    expect(result.current.openHands).toBeNull();
  });

  it('emits JOIN_ROOM with asSpectator: true on spectateRoom()', async () => {
    const { result } = renderHook(() => useSocketGame({ autoConnect: true }));

    mockSocket.emit.mockImplementation((event, _data, callback) => {
      if (event === 'JOIN_ROOM' && typeof callback === 'function') {
        callback({ ok: true, roomId: 'ROOM1', isSpectator: true, isPureSpectator: true, queuePosition: 0 });
      }
    });

    let res: any;
    await act(async () => {
      res = await result.current.spectateRoom(' room1 ', 'Watcher');
    });

    expect(mockSocket.emit).toHaveBeenCalledWith(
      'JOIN_ROOM',
      { roomId: 'ROOM1', nickname: 'Watcher', asSpectator: true, clientId: expect.any(String) },
      expect.any(Function)
    );
    expect(res.ok).toBe(true);
  });

  it('persists clientId in localStorage, auto-emits REJOIN_ROOM on reconnect while active, skips after leaveRoom(), and nudges reconnect on visibilitychange', async () => {
    localStorage.clear();
    const id1 = getOrCreateClientId();
    expect(id1).toBeTruthy();
    expect(localStorage.getItem('maciok_client_id')).toBe(id1);
    expect(getOrCreateClientId()).toBe(id1);

    const { result, unmount } = renderHook(() => useSocketGame({ autoConnect: true }));

    mockSocket.emit.mockImplementation((event, _data, callback) => {
      if (event === 'JOIN_ROOM' && typeof callback === 'function') {
        callback({ ok: true, roomId: 'SAFARI' });
      } else if (event === 'REJOIN_ROOM' && typeof callback === 'function') {
        callback({ ok: true, roomId: 'SAFARI', isSpectator: false });
      }
    });

    await act(async () => {
      await result.current.joinRoom('safari', 'iOSPlayer');
    });

    expect(mockSocket.emit).toHaveBeenCalledWith(
      'JOIN_ROOM',
      { roomId: 'SAFARI', nickname: 'iOSPlayer', clientId: id1 },
      expect.any(Function)
    );

    mockSocket.emit.mockClear();
    mockSocket.connect.mockClear();
    mockSocket.connected = false;

    // Returning to Safari triggers visibilitychange -> visible -> calls socket.connect()
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(mockSocket.connect).toHaveBeenCalledTimes(1);

    // Subsequent 'connect' event auto-emits REJOIN_ROOM with active session & clientId
    const connectHandler = mockSocket.on.mock.calls.find((c) => c[0] === 'connect')?.[1];
    expect(connectHandler).toBeDefined();

    act(() => {
      mockSocket.connected = true;
      connectHandler();
    });

    expect(mockSocket.emit).toHaveBeenCalledWith(
      'REJOIN_ROOM',
      { roomId: 'SAFARI', clientId: id1, nickname: 'iOSPlayer' },
      expect.any(Function)
    );

    // After explicit leaveRoom(), subsequent 'connect' MUST NOT emit REJOIN_ROOM
    act(() => {
      result.current.leaveRoom();
    });
    mockSocket.emit.mockClear();
    mockSocket.connect.mockClear();
    mockSocket.connected = false;

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(mockSocket.connect).not.toHaveBeenCalled();

    act(() => {
      connectHandler();
    });
    expect(mockSocket.emit).not.toHaveBeenCalledWith('REJOIN_ROOM', expect.anything(), expect.anything());

    // Unmount cleans up visibilitychange listener cleanly
    unmount();
    mockSocket.connect.mockClear();
    document.dispatchEvent(new Event('visibilitychange'));
    expect(mockSocket.connect).not.toHaveBeenCalled();
  });

  it('tracks ROOM_NOTICE events up to max 3 and auto-expires each after 3500ms', () => {
    vi.useFakeTimers();
    try {
      const { result } = renderHook(() => useSocketGame({ autoConnect: true }));
      expect(result.current.notices).toEqual([]);

      const noticeHandler = mockSocket.on.mock.calls.find((c) => c[0] === 'ROOM_NOTICE')?.[1];
      expect(noticeHandler).toBeDefined();

      act(() => {
        noticeHandler({ id: 'n1', type: 'player_joined', nickname: 'Alice', timestamp: 1 });
        noticeHandler({ id: 'n2', type: 'spectator_joined', nickname: 'Bob', timestamp: 2 });
        noticeHandler({ id: 'n3', type: 'player_left', nickname: 'Charlie', timestamp: 3 });
        noticeHandler({ id: 'n4', type: 'spectator_promoted', nickname: 'Dana', timestamp: 4 });
      });

      // Capped at 3 most recent notices
      expect(result.current.notices).toHaveLength(3);
      expect(result.current.notices.map((n) => n.id)).toEqual(['n2', 'n3', 'n4']);

      // Still present before 3500ms
      act(() => {
        vi.advanceTimersByTime(3400);
      });
      expect(result.current.notices).toHaveLength(3);

      // Auto-removed after 3500ms
      act(() => {
        vi.advanceTimersByTime(200);
      });
      expect(result.current.notices).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('emits NUDGE_TURN on nudgeTurn() and sets/auto-clears activeNudge after 3000ms on TURN_NUDGE', async () => {
    vi.useFakeTimers();
    try {
      const { result } = renderHook(() => useSocketGame({ autoConnect: true }));
      expect(result.current.activeNudge).toBeNull();

      const roomStateHandler = mockSocket.on.mock.calls.find((c) => c[0] === 'ROOM_STATE')?.[1];
      act(() => {
        roomStateHandler({
          roomId: 'NUDGE1',
          mode: '4P',
          status: 'PLAYING',
          dealerSeat: 0,
          currentTurnSeat: 1,
          tableWind: 'east',
          wallCount: 70,
          lastDiscard: null,
          lastDiscardSeat: null,
          mySeat: 0,
          myHand: [],
          opponents: [],
        });
      });

      mockSocket.emit.mockImplementation((event, _data, callback) => {
        if (event === 'NUDGE_TURN' && typeof callback === 'function') {
          callback({ ok: true });
        }
      });

      let nudgeRes: any;
      await act(async () => {
        nudgeRes = await result.current.nudgeTurn();
      });

      expect(mockSocket.emit).toHaveBeenCalledWith(
        'NUDGE_TURN',
        { roomId: 'NUDGE1' },
        expect.any(Function)
      );
      expect(nudgeRes).toEqual({ ok: true });

      const turnNudgeHandler = mockSocket.on.mock.calls.find((c) => c[0] === 'TURN_NUDGE')?.[1];
      expect(turnNudgeHandler).toBeDefined();

      const payload = {
        id: 'nudge-1',
        fromNickname: 'Alice',
        targetSeat: 1,
        targetNickname: 'Bob',
        timestamp: Date.now(),
      };

      act(() => {
        turnNudgeHandler(payload);
      });
      expect(result.current.activeNudge).toEqual(payload);

      // Still active before 3000ms
      act(() => {
        vi.advanceTimersByTime(2900);
      });
      expect(result.current.activeNudge).toEqual(payload);

      // Auto-clears after 3000ms
      act(() => {
        vi.advanceTimersByTime(200);
      });
      expect(result.current.activeNudge).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('handles adminLogin, live ADMIN_ROOMS_UPDATE, adminRefreshRooms, and adminLogout cleanly', async () => {
    const initialRooms = [
      {
        roomId: 'ROOM1',
        mode: '4P' as const,
        status: 'WAITING_LOBBY' as const,
        createdAt: 1000,
        capacity: 4,
        onlineHumanCount: 1,
        seatedCount: 1,
        players: [{ seat: 0, nickname: 'Host', isBot: false, isConnected: true, isHost: true }],
        spectatorCount: 0,
        spectators: [],
      },
    ];
    const updatedRooms = [
      {
        ...initialRooms[0],
        status: 'PLAYING' as const,
        onlineHumanCount: 2,
        spectatorCount: 1,
        spectators: [{ nickname: 'SpecA', isPureSpectator: true, isConnected: true }],
      },
    ];

    const { result } = renderHook(() => useSocketGame({ autoConnect: true }));
    expect(result.current.adminAuthenticated).toBe(false);
    expect(result.current.adminRooms).toEqual([]);

    mockSocket.emit.mockImplementation((event, _data, callback) => {
      if (event === 'ADMIN_LOGIN' && typeof callback === 'function') {
        callback({ ok: true, rooms: initialRooms });
      } else if (event === 'ADMIN_GET_ROOMS' && typeof callback === 'function') {
        callback({ ok: true, rooms: updatedRooms });
      } else if (event === 'ADMIN_LOGOUT' && typeof callback === 'function') {
        callback({ ok: true });
      }
    });

    let loginRes: any;
    await act(async () => {
      loginRes = await result.current.adminLogin('admin', 'admin');
    });

    expect(mockSocket.emit).toHaveBeenCalledWith(
      'ADMIN_LOGIN',
      { username: 'admin', password: 'admin' },
      expect.any(Function)
    );
    expect(loginRes).toEqual({ ok: true });
    expect(result.current.adminAuthenticated).toBe(true);
    expect(result.current.adminRooms).toEqual(initialRooms);
    expect(sessionStorage.getItem('maciok_admin_session')).toBe(
      JSON.stringify({ username: 'admin', password: 'admin' })
    );

    // Live ADMIN_ROOMS_UPDATE pushes updates while authenticated
    const adminUpdateHandler = mockSocket.on.mock.calls.find(
      (c) => c[0] === 'ADMIN_ROOMS_UPDATE'
    )?.[1];
    expect(adminUpdateHandler).toBeDefined();

    act(() => {
      adminUpdateHandler(updatedRooms);
    });
    expect(result.current.adminRooms).toEqual(updatedRooms);

    // adminRefreshRooms emits ADMIN_GET_ROOMS
    let refreshRes: any;
    await act(async () => {
      refreshRes = await result.current.adminRefreshRooms();
    });
    expect(mockSocket.emit).toHaveBeenCalledWith('ADMIN_GET_ROOMS', {}, expect.any(Function));
    expect(refreshRes).toEqual({ ok: true });

    // adminLogout emits ADMIN_LOGOUT and clears state + sessionStorage
    await act(async () => {
      await result.current.adminLogout();
    });
    expect(mockSocket.emit).toHaveBeenCalledWith('ADMIN_LOGOUT', {}, expect.any(Function));
    expect(result.current.adminAuthenticated).toBe(false);
    expect(result.current.adminRooms).toEqual([]);
    expect(sessionStorage.getItem('maciok_admin_session')).toBeNull();
  });

  it('clears stored admin sessionStorage on failed reconnect auth and ignores late reauth ack after logout', async () => {
    sessionStorage.setItem(
      'maciok_admin_session',
      JSON.stringify({ username: 'admin', password: 'stale-password' })
    );

    mockSocket.emit.mockImplementation((event, _data, callback) => {
      if (event === 'ADMIN_LOGIN' && typeof callback === 'function') {
        callback({ ok: false, error: 'Invalid username or password' });
      }
    });

    const { result, unmount } = renderHook(() => useSocketGame({ autoConnect: true }));
    const connectHandler = mockSocket.on.mock.calls.find((c) => c[0] === 'connect')?.[1];
    expect(connectHandler).toBeDefined();

    // First reconnect attempts ADMIN_LOGIN with stored creds -> fails -> clears sessionStorage
    act(() => {
      connectHandler();
    });

    expect(mockSocket.emit).toHaveBeenCalledWith(
      'ADMIN_LOGIN',
      { username: 'admin', password: 'stale-password' },
      expect.any(Function)
    );
    expect(result.current.adminAuthenticated).toBe(false);
    expect(sessionStorage.getItem('maciok_admin_session')).toBeNull();

    // Second reconnect must NOT retry ADMIN_LOGIN (no infinite retry loop)
    mockSocket.emit.mockClear();
    act(() => {
      connectHandler();
    });
    expect(mockSocket.emit).not.toHaveBeenCalledWith('ADMIN_LOGIN', expect.anything(), expect.anything());
    unmount();

    // Logout-during-reauth race: late ack after adminLogout() must NOT re-enable adminAuthenticated
    vi.clearAllMocks();
    sessionStorage.setItem(
      'maciok_admin_session',
      JSON.stringify({ username: 'admin', password: 'admin' })
    );
    let pendingReauthCallback: ((res: any) => void) | null = null;
    mockSocket.emit.mockImplementation((event, _data, callback) => {
      if (event === 'ADMIN_LOGIN' && typeof callback === 'function') {
        pendingReauthCallback = callback;
      } else if (event === 'ADMIN_LOGOUT' && typeof callback === 'function') {
        callback({ ok: true });
      }
    });

    const { result: raceResult } = renderHook(() => useSocketGame({ autoConnect: true }));
    const raceConnectHandler = mockSocket.on.mock.calls.find((c) => c[0] === 'connect')?.[1];

    act(() => {
      raceConnectHandler?.();
    });
    expect(pendingReauthCallback).not.toBeNull();

    await act(async () => {
      await raceResult.current.adminLogout();
    });
    expect(raceResult.current.adminAuthenticated).toBe(false);

    // Late ack arrives after logout -> ignored
    act(() => {
      pendingReauthCallback?.({
        ok: true,
        rooms: [
          {
            roomId: 'LATE1',
            mode: '4P',
            status: 'WAITING_LOBBY',
            createdAt: 1000,
            capacity: 4,
            onlineHumanCount: 1,
            seatedCount: 1,
            players: [],
            spectatorCount: 0,
            spectators: [],
          },
        ],
      });
    });

    expect(raceResult.current.adminAuthenticated).toBe(false);
    expect(raceResult.current.adminRooms).toEqual([]);
  });
});
