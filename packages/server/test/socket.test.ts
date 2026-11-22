import { describe, it, expect } from 'vitest';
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
      except: (exceptId: string) => ({
        emit: (event: string, ...args: any[]) => {
          for (const sock of this.sockets.values()) {
            if (sock.id !== exceptId && sock.rooms.has(target)) {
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

  it('handles disconnect and room garbage collection when no connected humans remain', () => {
    const io = new MockServer();
    const rooms = new Map<string, GameRoom>();
    setupSocketHandlers(io as any, rooms);

    const client1 = new MockSocket('client-1');
    io.emit('connection', client1);

    let createdRoomId = '';
    client1.emit('CREATE_ROOM', { mode: '4P', nickname: 'Host' }, (res: any) => {
      createdRoomId = res.roomId;
    });

    // Fill with bots and start game
    client1.emit('FILL_BOTS', { roomId: createdRoomId });
    client1.emit('START_GAME', { roomId: createdRoomId });

    expect(rooms.has(createdRoomId)).toBe(true);

    // Disconnect sole human player
    client1.emit('disconnect');

    // Room should be cleaned up even though bots are in the room
    expect(rooms.has(createdRoomId)).toBe(false);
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
    expect(room.status).toBe('PLAYING');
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
    expect(room.status).toBe('PLAYING');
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

  it('handles host disconnect by migrating host without destroying room while other players are present', () => {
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
    const room = rooms.get(roomId)!;

    // Host disconnects
    host.emit('disconnect');

    // Room should NOT be destroyed; guest is promoted to host
    expect(rooms.has(roomId)).toBe(true);
    expect(room.hostId).toBe('guest-1');
    expect(room.hostSeat).toBe(1);

    // Guest should NOT receive HOST_LEFT
    expect(guest.emittedEvents.some((e) => e.event === 'HOST_LEFT')).toBe(false);

    // When the sole remaining human (guest) disconnects, room is destroyed
    guest.emit('disconnect');
    expect(rooms.has(roomId)).toBe(false);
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
});
