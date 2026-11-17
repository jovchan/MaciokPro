import { describe, it, expect } from 'vitest';
import { EventEmitter } from 'events';
import { setupSocketHandlers } from '../src/socketHandler';
import { GameRoom } from '../src/room';
import { createTile, Meld } from '@mahcok/shared';

class MockSocket extends EventEmitter {
  public id: string;
  public rooms = new Set<string>();
  public emittedEvents: { event: string; args: any[] }[] = [];

  constructor(id: string) {
    super();
    this.id = id;
  }

  join(room: string) {
    this.rooms.add(room);
  }

  leave(room: string) {
    this.rooms.delete(room);
  }

  override emit(event: string, ...args: any[]): boolean {
    this.emittedEvents.push({ event, args });
    return super.emit(event, ...args);
  }
}

class MockServer extends EventEmitter {
  public sockets = new Map<string, MockSocket>();

  to(_target: string) {
    return {
      emit: () => {},
      except: () => ({
        emit: () => {},
      }),
    };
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
});
