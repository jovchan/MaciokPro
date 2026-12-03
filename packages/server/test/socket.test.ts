import { describe, it, expect, vi } from 'vitest';
import { EventEmitter } from 'events';
import { setupSocketHandlers } from '../src/socketHandler';
import { GameRoom } from '../src/room';
import { createTile, Meld } from '@mahcok/shared';

class MockSocket extends EventEmitter {
  public id: string;
  public rooms = new Set<string>();
  public emittedEvents: { event: string; args: any[] }[] = [];
  public server?: MockServer;

  constructor(id: string, server?: MockServer) {
    super();
    this.id = id;
    this.server = server;
  }

  join(room: string) {
    this.rooms.add(room);
  }

  leave(room: string) {
    this.rooms.delete(room);
  }

  to(target: string) {
    return {
      emit: (event: string, ...args: any[]) => {
        if (this.server) {
          for (const sock of this.server.sockets.values()) {
            if (sock.id !== this.id && sock.rooms.has(target)) {
              sock.emit(event, ...args);
            }
          }
        }
      },
    };
  }

  override emit(event: string, ...args: any[]): boolean {
    this.emittedEvents.push({ event, args });
    return super.emit(event, ...args);
  }
}

class MockServer extends EventEmitter {
  public sockets = new Map<string, MockSocket>();

  connectSocket(socket: MockSocket) {
    socket.server = this;
    this.sockets.set(socket.id, socket);
    this.emit('connection', socket);
  }

  to(target: string) {
    return {
      emit: (event: string, ...args: any[]) => {
        for (const sock of this.sockets.values()) {
          if (sock.rooms.has(target) || sock.id === target) {
            sock.emit(event, ...args);
          }
        }
      },
      except: (exceptTarget: string | string[]) => ({
        emit: (event: string, ...args: any[]) => {
          for (const sock of this.sockets.values()) {
            const isExcluded = Array.isArray(exceptTarget)
              ? exceptTarget.includes(sock.id)
              : sock.id === exceptTarget;
            if (!isExcluded && sock.rooms.has(target)) {
              sock.emit(event, ...args);
            }
          }
        },
      }),
    };
  }

  socketsLeave(target: string) {
    for (const sock of this.sockets.values()) {
      sock.leave(target);
    }
  }
}

describe('Socket Handler Suite', () => {
  it('handles CREATE_ROOM, JOIN_ROOM, FILL_BOTS, START_GAME, DISCARD_TILE lifecycle', () => {
    const io = new MockServer();
    const rooms = new Map<string, GameRoom>();
    setupSocketHandlers(io as any, rooms);

    const client1 = new MockSocket('client-1');
    io.emit('connection', client1);

    // 1. CREATE_ROOM
    let createdRoomId = '';
    client1.emit(
      'CREATE_ROOM',
      { mode: '4P', nickname: 'HostPlayer' },
      (res: any) => {
        expect(res.ok).toBe(true);
        expect(res.roomId).toBeDefined();
        createdRoomId = res.roomId;
      }
    );

    expect(rooms.has(createdRoomId)).toBe(true);
    const room = rooms.get(createdRoomId)!;
    expect(room.playerCount).toBe(1);
    expect(room.players[0]?.nickname).toBe('HostPlayer');
    room.botDelayMs = 5000;

    // 2. JOIN_ROOM
    const client2 = new MockSocket('client-2');
    io.emit('connection', client2);

    client2.emit(
      'JOIN_ROOM',
      { roomId: createdRoomId, nickname: 'SecondPlayer' },
      (res: any) => {
        expect(res.ok).toBe(true);
        expect(res.roomId).toBe(createdRoomId);
      }
    );
    expect(room.playerCount).toBe(2);

    // 3. FILL_BOTS
    client1.emit('FILL_BOTS', { roomId: createdRoomId }, (res: any) => {
      expect(res.ok).toBe(true);
    });
    expect(room.isFull).toBe(true);

    // 4. Non-host attempting to start game receives error
    client2.emit('START_GAME', { roomId: createdRoomId }, (res: any) => {
      expect(res.ok).toBe(false);
      expect(res.error).toBe('Only the host can start the game');
    });

    // 5. Host successfully starts game
    room.dealerSeat = 0;
    client1.emit('START_GAME', { roomId: createdRoomId }, (res: any) => {
      expect(res.ok).toBe(true);
    });
    expect(room.status).toBe('PLAYING');

    // 6. Calling START_GAME mid-game rejected
    client1.emit('START_GAME', { roomId: createdRoomId }, (res: any) => {
      expect(res.ok).toBe(false);
      expect(res.error).toBe('Game already in progress');
    });

    // 7. DISCARD_TILE - client 1 is dealer (seat 0)
    const discardId = room.hands[0][0].id;
    client1.emit(
      'DISCARD_TILE',
      { roomId: createdRoomId, tileId: discardId },
      (res: any) => {
        expect(res.ok).toBe(true);
      }
    );

    // 8. Non-turn player attempting discard receives error
    client1.emit(
      'DISCARD_TILE',
      { roomId: createdRoomId, tileId: 'invalid' },
      (res: any) => {
        expect(res.ok).toBe(false);
        expect(res.error).toBe('Not your turn');
      }
    );
  });

  it('handles CREATE_ROOM with tempo ("fast") and initializes room with fast timers', () => {
    const io = new MockServer();
    const rooms = new Map<string, GameRoom>();
    setupSocketHandlers(io as any, rooms);

    const client1 = new MockSocket('client-1');
    io.connectSocket(client1);

    let createdRoomId = '';
    client1.emit(
      'CREATE_ROOM',
      { mode: '4P', nickname: 'FastHost', tempo: 'fast' },
      (res: any) => {
        expect(res.ok).toBe(true);
        expect(res.roomId).toBeDefined();
        createdRoomId = res.roomId;
      }
    );

    expect(rooms.has(createdRoomId)).toBe(true);
    const room = rooms.get(createdRoomId)!;
    expect(room.tempo).toBe('fast');
    expect(room.turnSecondsLeft).toBe(30);
    expect(room.claimSecondsLeft).toBe(10);

    const roomStateEvents = client1.emittedEvents.filter((e) => e.event === 'ROOM_STATE');
    expect(roomStateEvents.length).toBeGreaterThanOrEqual(1);
    const latestState = roomStateEvents[roomStateEvents.length - 1].args[0];
    expect(latestState.roomTempo).toBe('fast');
    expect(latestState.maxTurnSeconds).toBe(30);
    expect(latestState.maxClaimSeconds).toBe(10);
  });

  it('handles room:create event with default tempo ("casual")', () => {
    const io = new MockServer();
    const rooms = new Map<string, GameRoom>();
    setupSocketHandlers(io as any, rooms);

    const client1 = new MockSocket('client-1');
    io.connectSocket(client1);

    let createdRoomId = '';
    client1.emit(
      'room:create',
      { mode: '3P', nickname: 'CasualHost' },
      (res: any) => {
        expect(res.ok).toBe(true);
        createdRoomId = res.roomId;
      }
    );

    expect(rooms.has(createdRoomId)).toBe(true);
    const room = rooms.get(createdRoomId)!;
    expect(room.tempo).toBe('casual');
    expect(room.turnSecondsLeft).toBe(60);
    expect(room.claimSecondsLeft).toBe(20);
  });

  it('handles in-turn DECLARE_KONG event over Socket.io', () => {
    const io = new MockServer();
    const rooms = new Map<string, GameRoom>();
    setupSocketHandlers(io as any, rooms);

    const client1 = new MockSocket('client-1');
    io.emit('connection', client1);

    let createdRoomId = '';
    client1.emit('CREATE_ROOM', { mode: '4P', nickname: 'Host' }, (res: any) => {
      createdRoomId = res.roomId;
    });

    client1.emit('FILL_BOTS', { roomId: createdRoomId });
    client1.emit('START_GAME', { roomId: createdRoomId });
    const room = rooms.get(createdRoomId)!;

    const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);
    // Give Host four Red Dragons
    const dragons = [
      t('dragon', 'red', 0),
      t('dragon', 'red', 1),
      t('dragon', 'red', 2),
      t('dragon', 'red', 3),
    ];
    room.players[0]!.hand = [...dragons, t('tong', 1, 0)];
    room.hands[0] = room.players[0]!.hand;
    room.currentTurnSeat = 0;

    // 1. Declare concealed kong over socket
    client1.emit(
      'DECLARE_KONG',
      {
        roomId: createdRoomId,
        type: 'concealed',
        tileSample: dragons[0],
      },
      (res: any) => {
        expect(res.ok).toBe(true);
      }
    );

    expect(room.players[0]!.melds.length).toBe(1);
    expect(room.players[0]!.melds[0].type).toBe('kong');
    expect(room.players[0]!.melds[0].isConcealed).toBe(true);

    // 2. Setup an exposed Pong and a 4th matching tile for promoted kong
    const pongMeld: Meld = {
      type: 'pong',
      tiles: [t('tong', 2, 0), t('tong', 2, 1), t('tong', 2, 2)],
      sourceSeat: 1,
      isConcealed: false,
    };
    room.players[0]!.melds.push(pongMeld);
    const fourthTile = t('tong', 2, 3);
    room.players[0]!.hand.push(fourthTile);
    room.hands[0] = room.players[0]!.hand;

    client1.emit(
      'DECLARE_KONG',
      {
        roomId: createdRoomId,
        type: 'promoted',
        tileId: fourthTile.id,
      },
      (res: any) => {
        expect(res.ok).toBe(true);
      }
    );

    expect(pongMeld.type).toBe('kong');
    expect(pongMeld.tiles.length).toBe(4);
  });

  it('handles disconnect grace period and room garbage collection when no connected humans remain after 60s', () => {
    vi.useFakeTimers();
    try {
      const io = new MockServer();
      const rooms = new Map<string, GameRoom>();
      setupSocketHandlers(io as any, rooms);

      const client1 = new MockSocket('client-1');
      io.emit('connection', client1);

      let createdRoomId = '';
      client1.emit('CREATE_ROOM', { mode: '4P', nickname: 'Host', clientId: 'cid-host' }, (res: any) => {
        createdRoomId = res.roomId;
      });

      // Fill with bots and start game
      client1.emit('FILL_BOTS', { roomId: createdRoomId });
      client1.emit('START_GAME', { roomId: createdRoomId });

      expect(rooms.has(createdRoomId)).toBe(true);
      const room = rooms.get(createdRoomId)!;

      // Disconnect sole human player -> preserved during 60s grace window
      client1.emit('disconnect');
      expect(rooms.has(createdRoomId)).toBe(true);
      expect(room.players[0]!.isBot).toBe(false);
      expect(room.players[0]!.isConnected).toBe(false);

      // After 60s grace expires, room is cleaned up even though bots are in the room
      vi.advanceTimersByTime(60_000);
      expect(rooms.has(createdRoomId)).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('handles host LEAVE_ROOM in WAITING_LOBBY by migrating host to guest without emitting HOST_LEFT', () => {
    const io = new MockServer();
    const rooms = new Map<string, GameRoom>();
    setupSocketHandlers(io as any, rooms);

    const host = new MockSocket('host-1');
    const guest = new MockSocket('guest-1');
    io.connectSocket(host);
    io.connectSocket(guest);

    let roomId = '';
    host.emit('CREATE_ROOM', { mode: '4P', nickname: 'TheHost' }, (res: any) => {
      roomId = res.roomId;
    });

    guest.emit('JOIN_ROOM', { roomId, nickname: 'TheGuest' }, (res: any) => {
      expect(res.ok).toBe(true);
    });

    expect(rooms.has(roomId)).toBe(true);
    expect(host.rooms.has(roomId)).toBe(true);
    expect(guest.rooms.has(roomId)).toBe(true);

    const room = rooms.get(roomId)!;
    expect(room.hostId).toBe('host-1');
    expect(room.hostSeat).toBe(0);

    // Host leaves room
    let leaveRes: any;
    host.emit('LEAVE_ROOM', { roomId }, (res: any) => {
      leaveRes = res;
    });

    expect(leaveRes?.ok).toBe(true);

    // Room must NOT be destroyed because guest is present
    expect(rooms.has(roomId)).toBe(true);
    expect(host.rooms.has(roomId)).toBe(false);
    expect(guest.rooms.has(roomId)).toBe(true);

    // Host should migrate to guest
    expect(room.hostId).toBe('guest-1');
    expect(room.hostSeat).toBe(1);
    expect(room.players[0]).toBeNull();

    // Guest must NOT have received HOST_LEFT
    const hostLeftEvent = guest.emittedEvents.find((e) => e.event === 'HOST_LEFT');
    expect(hostLeftEvent).toBeUndefined();

    // Migrated host should now be able to fill bots and start the game
    guest.emit('FILL_BOTS', { roomId });
    expect(room.isFull).toBe(true);

    guest.emit('START_GAME', { roomId }, (startRes: any) => {
      expect(startRes.ok).toBe(true);
    });
    expect(['PLAYING', 'CLAIM_PHASE']).toContain(room.status);
  });

  it('handles host LEAVE_ROOM in active game by converting host to bot and migrating host without emitting HOST_LEFT', () => {
    const io = new MockServer();
    const rooms = new Map<string, GameRoom>();
    setupSocketHandlers(io as any, rooms);

    const host = new MockSocket('host-1');
    const guest = new MockSocket('guest-1');
    io.connectSocket(host);
    io.connectSocket(guest);

    let roomId = '';
    host.emit('CREATE_ROOM', { mode: '4P', nickname: 'TheHost' }, (res: any) => {
      roomId = res.roomId;
    });

    guest.emit('JOIN_ROOM', { roomId, nickname: 'TheGuest' }, (res: any) => {
      expect(res.ok).toBe(true);
    });

    const room = rooms.get(roomId)!;
    host.emit('FILL_BOTS', { roomId });
    host.emit('START_GAME', { roomId });
    expect(room.status).toBe('PLAYING');

    // Host leaves room during active game
    let leaveRes: any;
    host.emit('LEAVE_ROOM', { roomId }, (res: any) => {
      leaveRes = res;
    });

    expect(leaveRes?.ok).toBe(true);

    // Room continues
    expect(rooms.has(roomId)).toBe(true);
    expect(['PLAYING', 'CLAIM_PHASE']).toContain(room.status);
    expect(host.rooms.has(roomId)).toBe(false);
    expect(guest.rooms.has(roomId)).toBe(true);

    // Host migrated to guest
    expect(room.hostId).toBe('guest-1');
    expect(room.hostSeat).toBe(1);

    // Departing host replaced by bot
    expect(room.players[0]!.isBot).toBe(true);
    expect(room.players[0]!.isConnected).toBe(true);
    expect(room.players[0]!.nickname).toBe('Bot (TheHost)');

    // No HOST_LEFT event
    expect(guest.emittedEvents.some((e) => e.event === 'HOST_LEFT')).toBe(false);
  });

  it('handles non-host LEAVE_ROOM by removing player and keeping room active for remaining players', () => {
    const io = new MockServer();
    const rooms = new Map<string, GameRoom>();
    setupSocketHandlers(io as any, rooms);

    const host = new MockSocket('host-1');
    const guest = new MockSocket('guest-1');
    io.connectSocket(host);
    io.connectSocket(guest);

    let roomId = '';
    host.emit('CREATE_ROOM', { mode: '4P', nickname: 'TheHost' }, (res: any) => {
      roomId = res.roomId;
    });

    guest.emit('JOIN_ROOM', { roomId, nickname: 'TheGuest' }, (res: any) => {
      expect(res.ok).toBe(true);
    });

    const room = rooms.get(roomId)!;
    expect(room.playerCount).toBe(2);

    // Guest leaves
    let leaveRes: any;
    guest.emit('LEAVE_ROOM', { roomId }, (res: any) => {
      leaveRes = res;
    });

    expect(leaveRes?.ok).toBe(true);

    // Room should remain active with host
    expect(rooms.has(roomId)).toBe(true);
    expect(room.playerCount).toBe(1);
    expect(guest.rooms.has(roomId)).toBe(false);
    expect(host.rooms.has(roomId)).toBe(true);

    // No HOST_LEFT event emitted
    expect(host.emittedEvents.some((e) => e.event === 'HOST_LEFT')).toBe(false);
  });

  it('handles host disconnect by preserving seat during grace window, then migrating host after 60s expiry without destroying room while other players are present', () => {
    vi.useFakeTimers();
    try {
      const io = new MockServer();
      const rooms = new Map<string, GameRoom>();
      setupSocketHandlers(io as any, rooms);

      const host = new MockSocket('host-1');
      const guest = new MockSocket('guest-1');
      io.connectSocket(host);
      io.connectSocket(guest);

      let roomId = '';
      host.emit('CREATE_ROOM', { mode: '4P', nickname: 'TheHost', clientId: 'cid-host' }, (res: any) => {
        roomId = res.roomId;
      });

      guest.emit('JOIN_ROOM', { roomId, nickname: 'TheGuest', clientId: 'cid-guest' }, (res: any) => {
        expect(res.ok).toBe(true);
      });

      expect(rooms.has(roomId)).toBe(true);
      const room = rooms.get(roomId)!;

      // Host disconnects -> preserved during grace window
      host.emit('disconnect');
      expect(rooms.has(roomId)).toBe(true);
      expect(room.players[0]!.isConnected).toBe(false);
      expect(room.hostId).toBe('host-1');

      // After 60s expiry, room is NOT destroyed and guest is promoted to host
      vi.advanceTimersByTime(60_000);
      expect(rooms.has(roomId)).toBe(true);
      expect(room.hostId).toBe('guest-1');
      expect(room.hostSeat).toBe(1);

      // Guest should NOT receive HOST_LEFT
      expect(guest.emittedEvents.some((e) => e.event === 'HOST_LEFT')).toBe(false);

      // When the sole remaining human (guest) disconnects and grace expires, room is destroyed
      guest.emit('disconnect');
      expect(rooms.has(roomId)).toBe(true);
      vi.advanceTimersByTime(60_000);
      expect(rooms.has(roomId)).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('allows host to leave room and create a completely fresh, isolated room', () => {
    const io = new MockServer();
    const rooms = new Map<string, GameRoom>();
    setupSocketHandlers(io as any, rooms);

    const host = new MockSocket('host-1');
    io.connectSocket(host);

    let firstRoomId = '';
    host.emit('CREATE_ROOM', { mode: '4P', nickname: 'TheHost' }, (res: any) => {
      firstRoomId = res.roomId;
    });

    expect(rooms.has(firstRoomId)).toBe(true);
    expect(host.rooms.has(firstRoomId)).toBe(true);

    // Host fills bots and starts game
    host.emit('FILL_BOTS', { roomId: firstRoomId });
    host.emit('START_GAME', { roomId: firstRoomId });
    expect(rooms.get(firstRoomId)!.status).toBe('PLAYING');

    // Host leaves room
    let leaveRes: any;
    host.emit('LEAVE_ROOM', { roomId: firstRoomId }, (res: any) => {
      leaveRes = res;
    });
    expect(leaveRes?.ok).toBe(true);
    expect(rooms.has(firstRoomId)).toBe(false);
    expect(host.rooms.has(firstRoomId)).toBe(false);

    // Host creates a new room
    let secondRoomId = '';
    host.emit('CREATE_ROOM', { mode: '4P', nickname: 'TheHost' }, (res: any) => {
      expect(res.ok).toBe(true);
      secondRoomId = res.roomId;
    });

    expect(secondRoomId).toBeDefined();
    expect(secondRoomId).not.toBe(firstRoomId);
    expect(rooms.has(secondRoomId)).toBe(true);
    expect(rooms.has(firstRoomId)).toBe(false);
    expect(host.rooms.has(secondRoomId)).toBe(true);
    expect(host.rooms.has(firstRoomId)).toBe(false);

    const secondRoom = rooms.get(secondRoomId)!;
    expect(secondRoom.status).toBe('WAITING_LOBBY');
    expect(secondRoom.playerCount).toBe(1);
    expect(secondRoom.hostId).toBe('host-1');
  });

  it('allows joining in-progress or full game as spectator and receives spectator ROOM_STATE', () => {
    const io = new MockServer();
    const rooms = new Map<string, GameRoom>();
    setupSocketHandlers(io as any, rooms);

    const host = new MockSocket('host-1');
    io.connectSocket(host);

    let roomId = '';
    host.emit('CREATE_ROOM', { mode: '4P', nickname: 'Host' }, (res: any) => {
      roomId = res.roomId;
    });

    // Fill bots and start game so room is in progress and full
    host.emit('FILL_BOTS', { roomId });
    host.emit('START_GAME', { roomId });

    const spectator = new MockSocket('spec-1');
    io.connectSocket(spectator);

    let joinRes: any;
    spectator.emit('JOIN_ROOM', { roomId, nickname: 'Watcher' }, (res: any) => {
      joinRes = res;
    });

    expect(joinRes.ok).toBe(true);
    expect(joinRes.isSpectator).toBe(true);
    expect(joinRes.queuePosition).toBe(1);
    expect(spectator.rooms.has(roomId)).toBe(true);

    const room = rooms.get(roomId)!;
    expect(room.spectators.size).toBe(1);
    expect(room.spectatorQueue).toEqual(['spec-1']);

    // Check emitted ROOM_STATE on spectator
    const roomStateEvents = spectator.emittedEvents.filter((e) => e.event === 'ROOM_STATE');
    expect(roomStateEvents.length).toBeGreaterThanOrEqual(1);
    const latestState = roomStateEvents[roomStateEvents.length - 1].args[0];
    expect(latestState.isSpectator).toBe(true);
    expect(latestState.spectatorQueuePosition).toBe(1);
    expect(latestState.openHands).toBeDefined();
    expect(latestState.mySeat).toBeUndefined();
  });

  it('enforces NEXT_ROUND authorization: allows host or #1 spectator when host is bot', () => {
    const io = new MockServer();
    const rooms = new Map<string, GameRoom>();
    setupSocketHandlers(io as any, rooms);

    const host = new MockSocket('host-1');
    const guest = new MockSocket('guest-1');
    const spec1 = new MockSocket('spec-1');
    const spec2 = new MockSocket('spec-2');

    io.connectSocket(host);
    io.connectSocket(guest);
    io.connectSocket(spec1);
    io.connectSocket(spec2);

    let roomId = '';
    host.emit('CREATE_ROOM', { mode: '4P', nickname: 'Host' }, (res: any) => {
      roomId = res.roomId;
    });

    guest.emit('JOIN_ROOM', { roomId, nickname: 'Guest' });
    host.emit('FILL_BOTS', { roomId });
    host.emit('START_GAME', { roomId });

    const room = rooms.get(roomId)!;
    room.status = 'ROUND_OVER';
    room.roundResult = { isDraw: true };

    // Guest tries to call NEXT_ROUND while host is active human -> rejected
    let guestRes: any;
    guest.emit('NEXT_ROUND', { roomId }, (res: any) => {
      guestRes = res;
    });
    expect(guestRes?.ok).toBe(false);

    // Host calls NEXT_ROUND -> accepted
    let hostRes: any;
    host.emit('NEXT_ROUND', { roomId }, (res: any) => {
      hostRes = res;
    });
    expect(hostRes?.ok).toBe(true);

    // Spectators join while game is in progress
    spec1.emit('JOIN_ROOM', { roomId, nickname: 'Spec1' });
    spec2.emit('JOIN_ROOM', { roomId, nickname: 'Spec2' });
    expect(room.spectatorQueue).toEqual(['spec-1', 'spec-2']);

    // End round again
    room.status = 'ROUND_OVER';
    room.roundResult = { isDraw: true };

    // Host and guest leave -> all seated players are bots, but room survives because spectators exist
    host.emit('LEAVE_ROOM', { roomId });
    guest.emit('LEAVE_ROOM', { roomId });
    expect(rooms.has(roomId)).toBe(true);
    expect(room.players.every((p) => p!.isBot)).toBe(true);
    expect(room.spectatorQueue).toEqual(['spec-1', 'spec-2']);

    // Spec2 (#2 spectator) tries to call NEXT_ROUND -> rejected
    let spec2Res: any;
    spec2.emit('NEXT_ROUND', { roomId }, (res: any) => {
      spec2Res = res;
    });
    expect(spec2Res?.ok).toBe(false);

    // Spec1 (#1 spectator) calls NEXT_ROUND -> accepted!
    let spec1Res: any;
    spec1.emit('NEXT_ROUND', { roomId }, (res: any) => {
      spec1Res = res;
    });
    expect(spec1Res?.ok).toBe(true);

    // Spec1 was promoted to Seat 0 and Spec2 to Seat 1!
    expect(room.players[0]!.id).toBe('spec-1');
    expect(room.players[0]!.isBot).toBe(false);
    expect(room.players[1]!.id).toBe('spec-2');
    expect(room.players[1]!.isBot).toBe(false);
  });

  it('removes spectator on LEAVE_ROOM and disconnects room when 0 humans remain', () => {
    const io = new MockServer();
    const rooms = new Map<string, GameRoom>();
    setupSocketHandlers(io as any, rooms);

    const host = new MockSocket('host-1');
    io.connectSocket(host);

    let roomId = '';
    host.emit('CREATE_ROOM', { mode: '4P', nickname: 'Host' }, (res: any) => {
      roomId = res.roomId;
    });

    host.emit('FILL_BOTS', { roomId });
    host.emit('START_GAME', { roomId });

    const spec = new MockSocket('spec-1');
    io.connectSocket(spec);
    spec.emit('JOIN_ROOM', { roomId, nickname: 'Spec' });

    const room = rooms.get(roomId)!;
    expect(room.spectators.size).toBe(1);

    // Host leaves -> bot takeover, room still has spectator so it stays alive
    host.emit('LEAVE_ROOM', { roomId });
    expect(rooms.has(roomId)).toBe(true);

    // Spectator leaves -> 0 humans remain -> room destroyed
    let specLeaveRes: any;
    spec.emit('LEAVE_ROOM', { roomId }, (res: any) => {
      specLeaveRes = res;
    });
    expect(specLeaveRes?.ok).toBe(true);
    expect(rooms.has(roomId)).toBe(false);
  });

  it('handles TOGGLE_CHEAT_VIEW and emits openHands ROOM_STATE ONLY to the requesting socket', () => {
    const io = new MockServer();
    const rooms = new Map<string, GameRoom>();
    setupSocketHandlers(io as any, rooms);

    const host = new MockSocket('host-1');
    const guest = new MockSocket('guest-1');
    io.connectSocket(host);
    io.connectSocket(guest);

    let roomId = '';
    host.emit('CREATE_ROOM', { mode: '4P', nickname: 'Host' }, (res: any) => {
      roomId = res.roomId;
    });
    guest.emit('JOIN_ROOM', { roomId, nickname: 'Guest' });
    host.emit('FILL_BOTS', { roomId });
    host.emit('START_GAME', { roomId });

    // Clear prior ROOM_STATE events to assert exact delivery on TOGGLE_CHEAT_VIEW
    host.emittedEvents = [];
    guest.emittedEvents = [];

    let enableRes: any;
    host.emit('TOGGLE_CHEAT_VIEW', { roomId, enabled: true }, (res: any) => {
      enableRes = res;
    });

    expect(enableRes).toEqual({ ok: true, enabled: true });

    // Host received a private ROOM_STATE with openHands
    const hostStateEvents = host.emittedEvents.filter((e) => e.event === 'ROOM_STATE');
    expect(hostStateEvents).toHaveLength(1);
    const hostState = hostStateEvents[0].args[0];
    expect(hostState.isSpectator).toBe(false);
    expect(hostState.mySeat).toBe(0);
    expect(hostState.openHands).toBeDefined();
    expect(Object.keys(hostState.openHands)).toHaveLength(4);

    // Guest did NOT receive any ROOM_STATE from host's cheat toggle
    const guestStateEvents = guest.emittedEvents.filter((e) => e.event === 'ROOM_STATE');
    expect(guestStateEvents).toHaveLength(0);

    // Disabling cheat vision revokes openHands only for host
    host.emittedEvents = [];
    let disableRes: any;
    host.emit('TOGGLE_CHEAT_VIEW', { roomId, enabled: false }, (res: any) => {
      disableRes = res;
    });

    expect(disableRes).toEqual({ ok: true, enabled: false });
    const hostDisabledEvents = host.emittedEvents.filter((e) => e.event === 'ROOM_STATE');
    expect(hostDisabledEvents).toHaveLength(1);
    expect(hostDisabledEvents[0].args[0].openHands).toBeUndefined();
    expect(guest.emittedEvents.filter((e) => e.event === 'ROOM_STATE')).toHaveLength(0);

    // Unknown socket / missing room returns error
    const outsider = new MockSocket('outsider-1');
    io.connectSocket(outsider);
    let errRes: any;
    outsider.emit('TOGGLE_CHEAT_VIEW', { enabled: true }, (res: any) => {
      errRes = res;
    });
    expect(errRes).toEqual({ ok: false, error: 'Room not found' });

    // Malformed non-string roomId does not throw
    let malformedRes: any;
    outsider.emit('TOGGLE_CHEAT_VIEW', { roomId: 12345 as any, enabled: true }, (res: any) => {
      malformedRes = res;
    });
    expect(malformedRes).toEqual({ ok: false, error: 'Room not found' });

    // Outsider passing a valid roomId is rejected as non-member and receives 0 ROOM_STATE events
    const room = rooms.get(roomId)!;
    outsider.emittedEvents = [];
    let nonMemberRes: any;
    outsider.emit('TOGGLE_CHEAT_VIEW', { roomId, enabled: true }, (res: any) => {
      nonMemberRes = res;
    });
    expect(nonMemberRes).toEqual({ ok: false, error: 'Player not in room' });
    expect(outsider.emittedEvents.filter((e) => e.event === 'ROOM_STATE')).toHaveLength(0);
    expect(room.cheatSockets.has('outsider-1')).toBe(false);
  });

  it('supports pure spectator JOIN_ROOM on non-full WAITING_LOBBY and emits ROOM_NOTICE events on join, leave, and promotion', () => {
    const io = new MockServer();
    const rooms = new Map<string, GameRoom>();
    setupSocketHandlers(io as any, rooms);

    const host = new MockSocket('host-1');
    const guest = new MockSocket('guest-1');
    const pureSpec = new MockSocket('pure-spec-1');
    const queuedSpec = new MockSocket('queued-spec-1');
    io.connectSocket(host);
    io.connectSocket(guest);
    io.connectSocket(pureSpec);
    io.connectSocket(queuedSpec);

    let roomId = '';
    host.emit('CREATE_ROOM', { mode: '4P', nickname: 'Host' }, (res: any) => {
      roomId = res.roomId;
    });
    const room = rooms.get(roomId)!;

    // 1. Pure spectator joins a non-full WAITING_LOBBY room via asSpectator: true
    let pureRes: any;
    pureSpec.emit(
      'JOIN_ROOM',
      { roomId, nickname: 'Observer', asSpectator: true },
      (res: any) => {
        pureRes = res;
      }
    );

    expect(pureRes).toEqual({
      ok: true,
      roomId,
      isSpectator: true,
      isPureSpectator: true,
      queuePosition: 0,
    });
    expect(room.playerCount).toBe(1);
    expect(room.spectatorQueue).toEqual([]);
    expect(room.spectators.get('pure-spec-1')?.pureSpectator).toBe(true);

    const pureStateEvents = pureSpec.emittedEvents.filter((e) => e.event === 'ROOM_STATE');
    expect(pureStateEvents.length).toBeGreaterThanOrEqual(1);
    const pureState = pureStateEvents[pureStateEvents.length - 1].args[0];
    expect(pureState.isSpectator).toBe(true);
    expect(pureState.isPureSpectator).toBe(true);
    expect(pureState.spectatorQueuePosition).toBeUndefined();

    // Host received ROOM_NOTICE spectator_joined for Observer
    const specJoinNotices = host.emittedEvents.filter(
      (e) => e.event === 'ROOM_NOTICE' && e.args[0]?.type === 'spectator_joined'
    );
    expect(specJoinNotices.length).toBeGreaterThanOrEqual(1);
    expect(specJoinNotices[specJoinNotices.length - 1].args[0].nickname).toBe('Observer');

    // 2. Regular player joins open seat in WAITING_LOBBY -> emits player_joined
    host.emittedEvents = [];
    guest.emit('JOIN_ROOM', { roomId, nickname: 'GuestPlayer' }, (res: any) => {
      expect(res.ok).toBe(true);
      expect(res.isSpectator).toBeUndefined();
    });
    const playerJoinNotices = host.emittedEvents.filter(
      (e) => e.event === 'ROOM_NOTICE' && e.args[0]?.type === 'player_joined'
    );
    expect(playerJoinNotices).toHaveLength(1);
    expect(playerJoinNotices[0].args[0].nickname).toBe('GuestPlayer');

    // 3. Start game, queued spectator joins, guest leaves -> emits player_left
    host.emit('FILL_BOTS', { roomId });
    host.emit('START_GAME', { roomId });
    queuedSpec.emit('JOIN_ROOM', { roomId, nickname: 'QueuedWatch' });

    host.emittedEvents = [];
    guest.emit('LEAVE_ROOM', { roomId });
    const leaveNotices = host.emittedEvents.filter(
      (e) => e.event === 'ROOM_NOTICE' && e.args[0]?.type === 'player_left'
    );
    expect(leaveNotices).toHaveLength(1);
    expect(leaveNotices[0].args[0].nickname).toBe('GuestPlayer');

    // 4. Next round promotes queued spectator -> emits spectator_promoted (pure spectator untouched)
    room.status = 'ROUND_OVER';
    room.roundResult = { isDraw: true };
    host.emittedEvents = [];
    host.emit('NEXT_ROUND', { roomId }, (res: any) => {
      expect(res.ok).toBe(true);
    });
    const promotedNotices = host.emittedEvents.filter(
      (e) => e.event === 'ROOM_NOTICE' && e.args[0]?.type === 'spectator_promoted'
    );
    expect(promotedNotices).toHaveLength(1);
    expect(promotedNotices[0].args[0].nickname).toBe('QueuedWatch');
    expect(room.spectators.has('pure-spec-1')).toBe(true);
  });

  it('keeps seat during 60s disconnect grace window, emits player_disconnected, and allows REJOIN_ROOM with same clientId to reclaim exact seat and hand', () => {
    vi.useFakeTimers();
    try {
      const io = new MockServer();
      const rooms = new Map<string, GameRoom>();
      setupSocketHandlers(io as any, rooms);

      const host = new MockSocket('host-old');
      const guest = new MockSocket('guest-1');
      io.connectSocket(host);
      io.connectSocket(guest);

      let roomId = '';
      host.emit('CREATE_ROOM', { mode: '4P', nickname: 'Alice', clientId: 'cid-alice' }, (res: any) => {
        expect(res.ok).toBe(true);
        roomId = res.roomId;
      });
      guest.emit('JOIN_ROOM', { roomId, nickname: 'Bob', clientId: 'cid-bob' }, (res: any) => {
        expect(res.ok).toBe(true);
      });

      host.emit('FILL_BOTS', { roomId });
      host.emit('START_GAME', { roomId });

      const room = rooms.get(roomId)!;
      room.setCheatVision('host-old', true);
      const originalHandIds = room.players[0]!.hand.map((t) => t.id);

      guest.emittedEvents = [];

      // Host socket disconnects (e.g. iOS Safari backgrounded)
      host.emit('disconnect');

      // Seat preserved, isConnected: false, player_disconnected notice sent to room
      expect(room.players[0]!.isBot).toBe(false);
      expect(room.players[0]!.isConnected).toBe(false);
      const discNotices = guest.emittedEvents.filter(
        (e) => e.event === 'ROOM_NOTICE' && e.args[0]?.type === 'player_disconnected'
      );
      expect(discNotices).toHaveLength(1);
      expect(discNotices[0].args[0].nickname).toBe('Alice');

      // New socket reconnects 20s later and emits REJOIN_ROOM with same clientId
      vi.advanceTimersByTime(20_000);
      guest.emittedEvents = [];

      const hostRejoined = new MockSocket('host-new');
      io.connectSocket(hostRejoined);

      let rejoinRes: any;
      hostRejoined.emit(
        'REJOIN_ROOM',
        { roomId: roomId.toLowerCase(), clientId: 'cid-alice', nickname: 'Alice' },
        (res: any) => {
          rejoinRes = res;
        }
      );

      expect(rejoinRes).toEqual({ ok: true, roomId, isSpectator: false });
      expect(hostRejoined.rooms.has(roomId)).toBe(true);
      expect(room.players[0]!.id).toBe('host-new');
      expect(room.players[0]!.isConnected).toBe(true);
      expect(room.hostId).toBe('host-new');
      expect(room.cheatSockets.has('host-new')).toBe(true);

      // Rejoined socket received ROOM_STATE with exact seat & hand intact
      const stateEvents = hostRejoined.emittedEvents.filter((e) => e.event === 'ROOM_STATE');
      expect(stateEvents.length).toBeGreaterThanOrEqual(1);
      const latestState = stateEvents[stateEvents.length - 1].args[0];
      expect(latestState.mySeat).toBe(0);
      expect(latestState.myHand.map((t: any) => t.id)).toEqual(originalHandIds);

      // Room received player_reconnected notice
      const reconnNotices = guest.emittedEvents.filter(
        (e) => e.event === 'ROOM_NOTICE' && e.args[0]?.type === 'player_reconnected'
      );
      expect(reconnNotices).toHaveLength(1);
      expect(reconnNotices[0].args[0].nickname).toBe('Alice');

      // Advancing past original 60s timer does NOT botify host
      vi.advanceTimersByTime(60_000);
      expect(room.players[0]!.isBot).toBe(false);
      expect(room.players[0]!.id).toBe('host-new');
    } finally {
      vi.useRealTimers();
    }
  });

  it('seamlessly reclaims seated player slot when re-joining via JOIN_ROOM with same clientId', () => {
    vi.useFakeTimers();
    try {
      const io = new MockServer();
      const rooms = new Map<string, GameRoom>();
      setupSocketHandlers(io as any, rooms);

      const host = new MockSocket('host-1');
      const guestOld = new MockSocket('guest-old');
      io.connectSocket(host);
      io.connectSocket(guestOld);

      let roomId = '';
      host.emit('CREATE_ROOM', { mode: '4P', nickname: 'Host', clientId: 'cid-host' }, (res: any) => {
        roomId = res.roomId;
      });
      guestOld.emit('JOIN_ROOM', { roomId, nickname: 'Guest', clientId: 'cid-guest' }, (res: any) => {
        expect(res.ok).toBe(true);
      });
      host.emit('FILL_BOTS', { roomId });
      host.emit('START_GAME', { roomId });

      const room = rooms.get(roomId)!;
      const guestHandIds = room.players[1]!.hand.map((t) => t.id);

      // Guest disconnects and refreshes Safari -> calls JOIN_ROOM with same clientId
      guestOld.emit('disconnect');
      const guestNew = new MockSocket('guest-new');
      io.connectSocket(guestNew);

      let joinRes: any;
      guestNew.emit(
        'JOIN_ROOM',
        { roomId, nickname: 'Guest', clientId: 'cid-guest' },
        (res: any) => {
          joinRes = res;
        }
      );

      expect(joinRes.ok).toBe(true);
      expect(joinRes.isSpectator).toBeFalsy();
      expect(room.spectators.size).toBe(0);
      expect(room.players[1]!.id).toBe('guest-new');
      expect(room.players[1]!.isConnected).toBe(true);
      expect(room.players[1]!.hand.map((t) => t.id)).toEqual(guestHandIds);

      // Grace timer cancelled -> stays human after 60s
      vi.advanceTimersByTime(60_000);
      expect(room.players[1]!.isBot).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('handles NUDGE_TURN: broadcasts TURN_NUDGE to room, enforces 2500ms per-socket cooldown, and rejects outsiders', () => {
    vi.useFakeTimers();
    try {
      const io = new MockServer();
      const rooms = new Map<string, GameRoom>();
      setupSocketHandlers(io as any, rooms);

      const host = new MockSocket('host-1');
      const guest = new MockSocket('guest-1');
      const outsider = new MockSocket('outsider-1');
      io.connectSocket(host);
      io.connectSocket(guest);
      io.connectSocket(outsider);

      let roomId = '';
      host.emit('CREATE_ROOM', { mode: '4P', nickname: 'Alice' }, (res: any) => {
        roomId = res.roomId;
      });
      guest.emit('JOIN_ROOM', { roomId, nickname: 'Bob' });
      host.emit('FILL_BOTS', { roomId });

      // Nudge in WAITING_LOBBY is rejected because game is not active
      let lobbyRes: any;
      host.emit('NUDGE_TURN', { roomId }, (res: any) => {
        lobbyRes = res;
      });
      expect(lobbyRes).toEqual({ ok: false, error: 'Game is not active' });

      host.emit('START_GAME', { roomId });
      const room = rooms.get(roomId)!;
      room.currentTurnSeat = 1; // Bob's turn

      host.emittedEvents = [];
      guest.emittedEvents = [];
      outsider.emittedEvents = [];

      // 1. Active member emits NUDGE_TURN -> broadcasts TURN_NUDGE to room sockets and acks { ok: true }
      let firstRes: any;
      host.emit('NUDGE_TURN', { roomId }, (res: any) => {
        firstRes = res;
      });
      expect(firstRes).toEqual({ ok: true });

      const hostNudges = host.emittedEvents.filter((e) => e.event === 'TURN_NUDGE');
      const guestNudges = guest.emittedEvents.filter((e) => e.event === 'TURN_NUDGE');
      const outsiderNudges = outsider.emittedEvents.filter((e) => e.event === 'TURN_NUDGE');
      expect(hostNudges).toHaveLength(1);
      expect(guestNudges).toHaveLength(1);
      expect(outsiderNudges).toHaveLength(0);

      expect(guestNudges[0].args[0]).toMatchObject({
        fromNickname: 'Alice',
        targetSeat: 1,
        targetNickname: 'Bob',
      });
      expect(typeof guestNudges[0].args[0].id).toBe('string');
      expect(typeof guestNudges[0].args[0].timestamp).toBe('number');

      // 2. Immediate second NUDGE_TURN within 2500ms cooldown -> rejected without broadcasting
      host.emittedEvents = [];
      guest.emittedEvents = [];
      let secondRes: any;
      host.emit('NUDGE_TURN', { roomId }, (res: any) => {
        secondRes = res;
      });
      expect(secondRes.ok).toBe(false);
      expect(secondRes.error).toBe('Cooldown active');
      expect(secondRes.cooldownMs).toBeGreaterThan(0);
      expect(guest.emittedEvents.filter((e) => e.event === 'TURN_NUDGE')).toHaveLength(0);

      // After 2500ms cooldown elapses, host can nudge again
      vi.advanceTimersByTime(2500);
      let thirdRes: any;
      host.emit('NUDGE_TURN', { roomId }, (res: any) => {
        thirdRes = res;
      });
      expect(thirdRes).toEqual({ ok: true });
      expect(guest.emittedEvents.filter((e) => e.event === 'TURN_NUDGE')).toHaveLength(1);

      // 3. Outsider socket passing valid roomId is rejected with 'Player not in room'
      guest.emittedEvents = [];
      let outsiderRes: any;
      outsider.emit('NUDGE_TURN', { roomId }, (res: any) => {
        outsiderRes = res;
      });
      expect(outsiderRes).toEqual({ ok: false, error: 'Player not in room' });
      expect(guest.emittedEvents.filter((e) => e.event === 'TURN_NUDGE')).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });

  describe('Admin Auth & Real-Time Room Broadcast', () => {
    it('rejects unauthenticated ADMIN_GET_ROOMS and sends zero ADMIN_ROOMS_UPDATE events', () => {
      const io = new MockServer();
      const rooms = new Map<string, GameRoom>();
      setupSocketHandlers(io as any, rooms);

      const outsider = new MockSocket('outsider-1');
      const host = new MockSocket('host-1');
      io.connectSocket(outsider);
      io.connectSocket(host);

      // Both 1-arg and 2-arg ADMIN_GET_ROOMS must be rejected when unauthenticated
      let getRoomsRes1: any;
      outsider.emit('ADMIN_GET_ROOMS', (res: any) => {
        getRoomsRes1 = res;
      });
      expect(getRoomsRes1).toEqual({ ok: false, error: 'Unauthorized' });

      let getRoomsRes2: any;
      outsider.emit('ADMIN_GET_ROOMS', {}, (res: any) => {
        getRoomsRes2 = res;
      });
      expect(getRoomsRes2).toEqual({ ok: false, error: 'Unauthorized' });

      // Room activity must not push ADMIN_ROOMS_UPDATE to unauthenticated sockets
      outsider.emittedEvents = [];
      host.emit('CREATE_ROOM', { mode: '4P', nickname: 'Alice' });
      expect(outsider.emittedEvents.filter((e) => e.event === 'ADMIN_ROOMS_UPDATE')).toHaveLength(0);
    });

    it('rejects ADMIN_LOGIN with invalid credentials without subscribing socket', () => {
      const io = new MockServer();
      const rooms = new Map<string, GameRoom>();
      setupSocketHandlers(io as any, rooms);

      const admin = new MockSocket('admin-bad');
      const host = new MockSocket('host-1');
      io.connectSocket(admin);
      io.connectSocket(host);

      let badPassRes: any;
      admin.emit('ADMIN_LOGIN', { username: 'admin', password: 'wrong' }, (res: any) => {
        badPassRes = res;
      });
      expect(badPassRes).toEqual({ ok: false, error: 'Invalid username or password' });

      let badUserRes: any;
      admin.emit('ADMIN_LOGIN', { username: 'root', password: 'admin' }, (res: any) => {
        badUserRes = res;
      });
      expect(badUserRes).toEqual({ ok: false, error: 'Invalid username or password' });

      // Must still be unauthorized and not receive broadcasts
      admin.emittedEvents = [];
      host.emit('CREATE_ROOM', { mode: '4P', nickname: 'Alice' });
      expect(admin.emittedEvents.filter((e) => e.event === 'ADMIN_ROOMS_UPDATE')).toHaveLength(0);

      let getRes: any;
      admin.emit('ADMIN_GET_ROOMS', {}, (res: any) => {
        getRes = res;
      });
      expect(getRes).toEqual({ ok: false, error: 'Unauthorized' });
    });

    it('authenticates ADMIN_LOGIN, streams live ADMIN_ROOMS_UPDATE on create/spectate/destroy, and stops after ADMIN_LOGOUT', () => {
      const io = new MockServer();
      const rooms = new Map<string, GameRoom>();
      setupSocketHandlers(io as any, rooms);

      const admin = new MockSocket('admin-1');
      const host1 = new MockSocket('host-1');
      const host2 = new MockSocket('host-2');
      const spec1 = new MockSocket('spec-1');
      io.connectSocket(admin);
      io.connectSocket(host1);
      io.connectSocket(host2);
      io.connectSocket(spec1);

      // Create an initial room before admin logs in
      let room1Id = '';
      host1.emit('CREATE_ROOM', { mode: '4P', nickname: 'Alice' }, (res: any) => {
        room1Id = res.roomId;
      });

      // Login with default admin/admin
      let loginRes: any;
      admin.emit('ADMIN_LOGIN', { username: 'admin', password: 'admin' }, (res: any) => {
        loginRes = res;
      });
      expect(loginRes?.ok).toBe(true);
      expect(loginRes?.rooms).toHaveLength(1);
      expect(loginRes.rooms[0]).toMatchObject({
        roomId: room1Id,
        mode: '4P',
        status: 'WAITING_LOBBY',
        capacity: 4,
        onlineHumanCount: 1,
        seatedCount: 1,
        spectatorCount: 0,
      });
      expect(loginRes.rooms[0].players[0]).toMatchObject({
        seat: 0,
        nickname: 'Alice',
        isBot: false,
        isConnected: true,
        isHost: true,
      });

      // Spectator joins room 1 -> admin receives live ADMIN_ROOMS_UPDATE
      admin.emittedEvents = [];
      spec1.emit('JOIN_ROOM', { roomId: room1Id, nickname: 'Watcher', asSpectator: true });

      const afterSpectatorUpdates = admin.emittedEvents.filter((e) => e.event === 'ADMIN_ROOMS_UPDATE');
      expect(afterSpectatorUpdates.length).toBeGreaterThanOrEqual(1);
      const latestAfterSpec = afterSpectatorUpdates[afterSpectatorUpdates.length - 1].args[0];
      expect(latestAfterSpec).toHaveLength(1);
      expect(latestAfterSpec[0].spectatorCount).toBe(1);
      expect(latestAfterSpec[0].spectators).toEqual([
        { nickname: 'Watcher', isPureSpectator: true, isConnected: true, queuePosition: undefined },
      ]);

      // Second room created -> admin receives live ADMIN_ROOMS_UPDATE with 2 rooms
      admin.emittedEvents = [];
      let room2Id = '';
      host2.emit('CREATE_ROOM', { mode: '3P', nickname: 'Bob' }, (res: any) => {
        room2Id = res.roomId;
      });

      const afterCreateUpdates = admin.emittedEvents.filter((e) => e.event === 'ADMIN_ROOMS_UPDATE');
      expect(afterCreateUpdates.length).toBeGreaterThanOrEqual(1);
      const latestAfterCreate = afterCreateUpdates[afterCreateUpdates.length - 1].args[0];
      expect(latestAfterCreate).toHaveLength(2);
      expect(latestAfterCreate.map((r: any) => r.roomId)).toContain(room1Id);
      expect(latestAfterCreate.map((r: any) => r.roomId)).toContain(room2Id);

      // Verify ADMIN_GET_ROOMS returns current live summaries while logged in (both 1-arg and 2-arg)
      let getRes: any;
      admin.emit('ADMIN_GET_ROOMS', (res: any) => {
        getRes = res;
      });
      expect(getRes?.ok).toBe(true);
      expect(getRes?.rooms).toHaveLength(2);

      // Destroy room 2 via host2 leaving -> admin receives live update with 1 room remaining
      admin.emittedEvents = [];
      host2.emit('LEAVE_ROOM', { roomId: room2Id });
      expect(rooms.has(room2Id)).toBe(false);

      const afterDestroyUpdates = admin.emittedEvents.filter((e) => e.event === 'ADMIN_ROOMS_UPDATE');
      expect(afterDestroyUpdates.length).toBeGreaterThanOrEqual(1);
      const latestAfterDestroy = afterDestroyUpdates[afterDestroyUpdates.length - 1].args[0];
      expect(latestAfterDestroy).toHaveLength(1);
      expect(latestAfterDestroy[0].roomId).toBe(room1Id);

      // Admin logs out -> further updates stop and ADMIN_GET_ROOMS returns Unauthorized
      let logoutRes: any;
      admin.emit('ADMIN_LOGOUT', (res: any) => {
        logoutRes = res;
      });
      expect(logoutRes).toEqual({ ok: true });

      admin.emittedEvents = [];
      host2.emit('CREATE_ROOM', { mode: '4P', nickname: 'Charlie' });
      expect(admin.emittedEvents.filter((e) => e.event === 'ADMIN_ROOMS_UPDATE')).toHaveLength(0);

      let afterLogoutGetRes: any;
      admin.emit('ADMIN_GET_ROOMS', {}, (res: any) => {
        afterLogoutGetRes = res;
      });
      expect(afterLogoutGetRes).toEqual({ ok: false, error: 'Unauthorized' });
    });

    it('broadcasts room destruction after disconnect grace expiry and cleans up disconnected admin sockets', () => {
      vi.useFakeTimers();
      try {
        const io = new MockServer();
        const rooms = new Map<string, GameRoom>();
        setupSocketHandlers(io as any, rooms);

        const admin = new MockSocket('admin-grace');
        const host = new MockSocket('host-grace');
        io.connectSocket(admin);
        io.connectSocket(host);

        admin.emit('ADMIN_LOGIN', { username: 'admin', password: 'admin' }, (res: any) => {
          expect(res.ok).toBe(true);
        });

        let roomId = '';
        host.emit('CREATE_ROOM', { mode: '4P', nickname: 'GraceHost', clientId: 'cid-grace' }, (res: any) => {
          roomId = res.roomId;
        });

        // Host disconnects -> grace window starts -> admin sees onlineHumanCount = 0
        admin.emittedEvents = [];
        host.emit('disconnect');
        const disconnectUpdates = admin.emittedEvents.filter((e) => e.event === 'ADMIN_ROOMS_UPDATE');
        expect(disconnectUpdates.length).toBeGreaterThanOrEqual(1);
        const latestDuringGrace = disconnectUpdates[disconnectUpdates.length - 1].args[0];
        expect(latestDuringGrace).toHaveLength(1);
        expect(latestDuringGrace[0].onlineHumanCount).toBe(0);

        // Grace expires -> room destroyed -> admin sees 0 rooms
        admin.emittedEvents = [];
        vi.advanceTimersByTime(60_000);
        expect(rooms.has(roomId)).toBe(false);
        const expiredUpdates = admin.emittedEvents.filter((e) => e.event === 'ADMIN_ROOMS_UPDATE');
        expect(expiredUpdates.length).toBeGreaterThanOrEqual(1);
        expect(expiredUpdates[expiredUpdates.length - 1].args[0]).toEqual([]);

        // Admin socket disconnects -> cleaned up from adminSockets
        admin.emit('disconnect');
        admin.emittedEvents = [];
        const host2 = new MockSocket('host-after');
        io.connectSocket(host2);
        host2.emit('CREATE_ROOM', { mode: '4P', nickname: 'After' });
        expect(admin.emittedEvents.filter((e) => e.event === 'ADMIN_ROOMS_UPDATE')).toHaveLength(0);
      } finally {
        vi.useRealTimers();
      }
    });

    it('honors ADMIN_USERNAME and ADMIN_PASSWORD environment overrides dynamically', () => {
      const prevUser = process.env.ADMIN_USERNAME;
      const prevPass = process.env.ADMIN_PASSWORD;
      try {
        process.env.ADMIN_USERNAME = 'superadmin';
        process.env.ADMIN_PASSWORD = 'secret-pass';

        const io = new MockServer();
        const rooms = new Map<string, GameRoom>();
        setupSocketHandlers(io as any, rooms);

        const admin = new MockSocket('admin-env');
        io.connectSocket(admin);

        let defaultRes: any;
        admin.emit('ADMIN_LOGIN', { username: 'admin', password: 'admin' }, (res: any) => {
          defaultRes = res;
        });
        expect(defaultRes).toEqual({ ok: false, error: 'Invalid username or password' });

        let envRes: any;
        admin.emit('ADMIN_LOGIN', { username: 'superadmin', password: 'secret-pass' }, (res: any) => {
          envRes = res;
        });
        expect(envRes).toEqual({ ok: true, rooms: [] });
      } finally {
        if (prevUser === undefined) {
          delete process.env.ADMIN_USERNAME;
        } else {
          process.env.ADMIN_USERNAME = prevUser;
        }
        if (prevPass === undefined) {
          delete process.env.ADMIN_PASSWORD;
        } else {
          process.env.ADMIN_PASSWORD = prevPass;
        }
      }
    });
  });
});
