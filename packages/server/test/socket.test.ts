import { describe, it, expect } from 'vitest';
import { EventEmitter } from 'events';
import { setupSocketHandlers } from '../src/socketHandler';
import { GameRoom } from '../src/room';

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

    // 4. START_GAME
    client1.emit('START_GAME', { roomId: createdRoomId }, (res: any) => {
      expect(res.ok).toBe(true);
    });
    expect(room.status).toBe('PLAYING');

    // 5. DISCARD_TILE - client 1 is dealer (seat 0)
    const discardId = room.hands[0][0].id;
    client1.emit(
      'DISCARD_TILE',
      { roomId: createdRoomId, tileId: discardId },
      (res: any) => {
        expect(res.ok).toBe(true);
      }
    );

    // 6. Non-turn player attempting discard receives error
    client1.emit(
      'DISCARD_TILE',
      { roomId: createdRoomId, tileId: 'invalid' },
      (res: any) => {
        expect(res.ok).toBe(false);
        expect(res.error).toBe('Not your turn');
      }
    );
  });

  it('handles disconnect and room cleanup', () => {
    const io = new MockServer();
    const rooms = new Map<string, GameRoom>();
    setupSocketHandlers(io as any, rooms);

    const client1 = new MockSocket('client-1');
    io.emit('connection', client1);

    let createdRoomId = '';
    client1.emit('CREATE_ROOM', { mode: '4P', nickname: 'Host' }, (res: any) => {
      createdRoomId = res.roomId;
    });

    expect(rooms.has(createdRoomId)).toBe(true);

    // Disconnect
    client1.emit('disconnect');
    // Once sole player leaves lobby, room is cleaned up
    expect(rooms.has(createdRoomId)).toBe(false);
  });
});
