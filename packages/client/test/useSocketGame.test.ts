// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useSocketGame } from '../src/hooks/useSocketGame';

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
      { mode: '4P', nickname: 'Tester', tempo: 'casual' },
      expect.any(Function)
    );
    expect(resCreate).toEqual({ ok: true, roomId: 'ROOM1' });

    let resCreateFast: any;
    await act(async () => {
      resCreateFast = await result.current.createRoom('3P', 'FastHost', 'fast');
    });

    expect(mockSocket.emit).toHaveBeenCalledWith(
      'CREATE_ROOM',
      { mode: '3P', nickname: 'FastHost', tempo: 'fast' },
      expect.any(Function)
    );
    expect(resCreateFast).toEqual({ ok: true, roomId: 'ROOM1' });

    let resJoin: any;
    await act(async () => {
      resJoin = await result.current.joinRoom('room2', 'Tester2');
    });

    expect(mockSocket.emit).toHaveBeenCalledWith(
      'JOIN_ROOM',
      { roomId: 'ROOM2', nickname: 'Tester2' },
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
      { mode: '4P', nickname: 'HostPlayer', tempo: 'casual' },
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
      { roomId: 'ROOM1', nickname: 'Watcher', asSpectator: true },
      expect.any(Function)
    );
    expect(res.ok).toBe(true);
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
});
