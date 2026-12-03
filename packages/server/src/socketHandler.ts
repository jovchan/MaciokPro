import { Server, Socket } from 'socket.io';
import { GameRoom } from './room.js';
import {
  GameMode,
  ClaimActionType,
  Tile,
  RoomTempo,
  RoomNotice,
  RoomNoticeType,
} from '@mahcok/shared';

export function emitRoomNotice(
  io: Server,
  roomId: string,
  type: RoomNoticeType,
  nickname: string
): void {
  const payload: RoomNotice = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type,
    nickname,
    timestamp: Date.now(),
  };
  io.to(roomId).emit('ROOM_NOTICE', payload);
}

export function broadcastRoomState(io: Server, room: GameRoom): void {
  const seatedIds = new Set<string>();
  for (const player of room.players) {
    if (player && !player.isBot && player.id) {
      seatedIds.add(player.id);
      const state = room.getSanitizedState(player.id);
      io.to(player.id).emit('ROOM_STATE', state);
    }
  }

  for (const spectatorId of room.spectators.keys()) {
    seatedIds.add(spectatorId);
    const state = room.getSanitizedState(spectatorId);
    io.to(spectatorId).emit('ROOM_STATE', state);
  }

  const spectatorState = room.getSanitizedState('__spectator__');
  io.to(room.id).except(Array.from(seatedIds)).emit('ROOM_STATE', spectatorState);
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 5; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function setupSocketHandlers(
  io: Server,
  rooms: Map<string, GameRoom> = new Map<string, GameRoom>()
): { rooms: Map<string, GameRoom> } {
  io.on('connection', (socket: Socket) => {
    const handleCreateRoom = (
      data: { mode?: GameMode; nickname?: string; tempo?: RoomTempo } = {},
      callback?: (res: { ok: boolean; roomId?: string; error?: string }) => void
    ) => {
      const mode = data.mode ?? '4P';
      const nickname = data.nickname?.trim() || 'Host';
      const tempo = data.tempo ?? 'casual';

      let roomId = generateRoomCode();
      while (rooms.has(roomId)) {
        roomId = generateRoomCode();
      }

      const room = new GameRoom(roomId, mode, tempo);
      room.hostId = socket.id;
      room.onStateChange = () => {
        broadcastRoomState(io, room);
      };
      room.onSpectatorPromoted = (promotedName) => {
        emitRoomNotice(io, room.id, 'spectator_promoted', promotedName);
      };

      room.addPlayer(socket.id, nickname);
      rooms.set(roomId, room);

      socket.join(roomId);
      broadcastRoomState(io, room);

      if (callback) {
        callback({ ok: true, roomId });
      }
    };

    socket.on('CREATE_ROOM', handleCreateRoom);
    socket.on('room:create', handleCreateRoom);

    socket.on(
      'JOIN_ROOM',
      (
        data: { roomId: string; nickname?: string; asSpectator?: boolean; clientId?: string },
        callback?: (res: {
          ok: boolean;
          roomId?: string;
          error?: string;
          isSpectator?: boolean;
          isPureSpectator?: boolean;
          queuePosition?: number;
        }) => void
      ) => {
        const { roomId, nickname, asSpectator, clientId } = data;
        const room = rooms.get(roomId?.trim().toUpperCase());

        if (!room) {
          const err = 'Room not found';
          socket.emit('ERROR', { message: err });
          callback?.({ ok: false, error: err });
          return;
        }

        if (asSpectator === true) {
          const cleanNickname = nickname?.trim() || 'Spectator';
          const queuePosition = room.addSpectator(socket.id, cleanNickname, {
            pureSpectator: true,
            clientId,
          });
          socket.join(room.id);
          broadcastRoomState(io, room);
          emitRoomNotice(io, room.id, 'spectator_joined', cleanNickname);
          callback?.({
            ok: true,
            roomId: room.id,
            isSpectator: true,
            isPureSpectator: true,
            queuePosition,
          });
          return;
        }

        if (room.isFull || room.status !== 'WAITING_LOBBY') {
          const cleanNickname = nickname?.trim() || 'Spectator';
          const queuePosition = room.addSpectator(socket.id, cleanNickname, {
            pureSpectator: false,
            clientId,
          });
          socket.join(room.id);
          broadcastRoomState(io, room);
          emitRoomNotice(io, room.id, 'spectator_joined', cleanNickname);
          callback?.({ ok: true, roomId: room.id, isSpectator: true, queuePosition });
          return;
        }

        const cleanNickname = nickname?.trim() || 'Player';
        const success = room.addPlayer(socket.id, cleanNickname);
        if (!success) {
          const err = 'Failed to join room';
          socket.emit('ERROR', { message: err });
          callback?.({ ok: false, error: err });
          return;
        }

        socket.join(room.id);
        broadcastRoomState(io, room);
        emitRoomNotice(io, room.id, 'player_joined', cleanNickname);
        callback?.({ ok: true, roomId: room.id });
      }
    );

    socket.on(
      'FILL_BOTS',
      (data: { roomId: string }, callback?: (res: { ok: boolean; error?: string }) => void) => {
        const room = rooms.get(data.roomId);
        if (!room) {
          callback?.({ ok: false, error: 'Room not found' });
          return;
        }

        room.fillWithBots();
        broadcastRoomState(io, room);
        callback?.({ ok: true });
      }
    );

    socket.on(
      'START_GAME',
      (data: { roomId: string }, callback?: (res: { ok: boolean; error?: string }) => void) => {
        const room = rooms.get(data.roomId);
        if (!room) {
          callback?.({ ok: false, error: 'Room not found' });
          return;
        }

        if (room.status !== 'WAITING_LOBBY') {
          const err = 'Game already in progress';
          socket.emit('ERROR', { message: err });
          callback?.({ ok: false, error: err });
          return;
        }

        const player = room.players.find((p) => p !== null && p.id === socket.id);
        const isHost = room.hostId ? room.hostId === socket.id : player?.seat === room.hostSeat;
        if (!player || !isHost) {
          const err = 'Only the host can start the game';
          socket.emit('ERROR', { message: err });
          callback?.({ ok: false, error: err });
          return;
        }

        if (!room.isFull) {
          const err = 'Cannot start game until all seats are filled';
          socket.emit('ERROR', { message: err });
          callback?.({ ok: false, error: err });
          return;
        }

        try {
          room.startGame();
          broadcastRoomState(io, room);
          callback?.({ ok: true });
        } catch (e: any) {
          socket.emit('ERROR', { message: e.message });
          callback?.({ ok: false, error: e.message });
        }
      }
    );

    socket.on(
      'DECLARE_KONG',
      (
        data: {
          roomId: string;
          type: 'concealed' | 'promoted';
          tileSample?: Tile;
          tileId?: string;
        },
        callback?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const room = rooms.get(data.roomId);
        if (!room) {
          callback?.({ ok: false, error: 'Room not found' });
          return;
        }

        const player = room.players.find((p) => p !== null && p.id === socket.id);
        if (!player) {
          callback?.({ ok: false, error: 'Player not in room' });
          return;
        }

        if (room.status !== 'PLAYING' || room.currentTurnSeat !== player.seat) {
          const err = 'Not your turn';
          socket.emit('ERROR', { message: err });
          callback?.({ ok: false, error: err });
          return;
        }

        let success = false;
        if (data.type === 'concealed') {
          if (!data.tileSample) {
            callback?.({ ok: false, error: 'Missing tileSample for concealed kong' });
            return;
          }
          success = room.declareConcealedKong(player.seat, data.tileSample);
        } else if (data.type === 'promoted') {
          if (!data.tileId) {
            callback?.({ ok: false, error: 'Missing tileId for promoted kong' });
            return;
          }
          success = room.declarePromotedKong(player.seat, data.tileId);
        } else {
          callback?.({ ok: false, error: 'Invalid kong type' });
          return;
        }

        if (!success) {
          const err = 'Failed to declare kong';
          socket.emit('ERROR', { message: err });
          callback?.({ ok: false, error: err });
          return;
        }

        broadcastRoomState(io, room);
        callback?.({ ok: true });
      }
    );

    socket.on(
      'DISCARD_TILE',
      (
        data: { roomId: string; tileId: string },
        callback?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const room = rooms.get(data.roomId);
        if (!room) {
          callback?.({ ok: false, error: 'Room not found' });
          return;
        }

        const player = room.players.find((p) => p !== null && p.id === socket.id);
        if (!player) {
          callback?.({ ok: false, error: 'Player not in room' });
          return;
        }

        if (room.status !== 'PLAYING' || room.currentTurnSeat !== player.seat) {
          const err = 'Not your turn';
          socket.emit('ERROR', { message: err });
          callback?.({ ok: false, error: err });
          return;
        }

        const tileInHand = player.hand.some((t) => t.id === data.tileId);
        if (!tileInHand) {
          const err = 'Tile not in hand';
          socket.emit('ERROR', { message: err });
          callback?.({ ok: false, error: err });
          return;
        }

        room.onTurnDiscard(player.seat, data.tileId);
        broadcastRoomState(io, room);
        callback?.({ ok: true });
      }
    );

    socket.on(
      'CLAIM_ACTION',
      (
        data: { roomId: string; action: ClaimActionType; tiles?: Tile[] },
        callback?: (res: { ok: boolean; error?: string }) => void
      ) => {
        const room = rooms.get(data.roomId);
        if (!room) {
          callback?.({ ok: false, error: 'Room not found' });
          return;
        }

        const player = room.players.find((p) => p !== null && p.id === socket.id);
        if (!player) {
          callback?.({ ok: false, error: 'Player not in room' });
          return;
        }

        room.onClaimAction(player.seat, data.action, data.tiles);
        broadcastRoomState(io, room);
        callback?.({ ok: true });
      }
    );

    socket.on(
      'NEXT_ROUND',
      (data: { roomId: string }, callback?: (res: { ok: boolean; error?: string }) => void) => {
        const room = rooms.get(data.roomId);
        if (!room) {
          callback?.({ ok: false, error: 'Room not found' });
          return;
        }

        if (room.status !== 'ROUND_OVER') {
          callback?.({ ok: false, error: 'Current round is not over' });
          return;
        }

        const isHost = room.hostId === socket.id;
        const isHostBot = !room.players.some((p) => p !== null && !p.isBot && p.id === room.hostId);
        const isFirstSpectator = room.spectatorQueue.length > 0 && socket.id === room.spectatorQueue[0];

        if (!isHost && !(isHostBot && isFirstSpectator)) {
          const err = 'Only the host or top spectator can start the next round';
          socket.emit('ERROR', { message: err });
          callback?.({ ok: false, error: err });
          return;
        }

        const promotedNicknames = room.nextRound();
        broadcastRoomState(io, room);
        for (const promotedName of promotedNicknames) {
          emitRoomNotice(io, room.id, 'spectator_promoted', promotedName);
        }
        callback?.({ ok: true });
      }
    );

    socket.on(
      'TOGGLE_CHEAT_VIEW',
      (
        data: { roomId?: string; enabled: boolean } = { enabled: false },
        callback?: (res: { ok: boolean; enabled?: boolean; error?: string }) => void
      ) => {
        const rawRoomId = typeof data?.roomId === 'string' ? data.roomId : undefined;
        let room = rawRoomId ? rooms.get(rawRoomId.toUpperCase()) : undefined;
        if (!room && rawRoomId) {
          room = rooms.get(rawRoomId);
        }
        if (!room) {
          for (const r of rooms.values()) {
            if (
              r.players.some((p) => p !== null && !p.isBot && p.id === socket.id) ||
              r.spectators.has(socket.id)
            ) {
              room = r;
              break;
            }
          }
        }

        if (!room) {
          callback?.({ ok: false, error: 'Room not found' });
          return;
        }

        const isMember =
          room.players.some((p) => p !== null && !p.isBot && p.id === socket.id) ||
          room.spectators.has(socket.id);
        if (!isMember) {
          callback?.({ ok: false, error: 'Player not in room' });
          return;
        }

        const enabled = Boolean(data?.enabled);
        room.setCheatVision(socket.id, enabled);
        io.to(socket.id).emit('ROOM_STATE', room.getSanitizedState(socket.id));
        callback?.({ ok: true, enabled });
      }
    );

    socket.on(
      'LEAVE_ROOM',
      (
        data?: { roomId?: string },
        callback?: (res: { ok: boolean; error?: string }) => void
      ) => {
        let room = data?.roomId ? rooms.get(data.roomId.toUpperCase()) : undefined;
        if (!room) {
          for (const r of rooms.values()) {
            if (
              r.players.some((p) => p !== null && p.id === socket.id) ||
              r.spectators.has(socket.id)
            ) {
              room = r;
              break;
            }
          }
        }

        if (!room) {
          if (data?.roomId) {
            socket.leave(data.roomId.toUpperCase());
          }
          callback?.({ ok: false, error: 'Room not found' });
          return;
        }

        socket.leave(room.id);

        const { roomDestroyed, departedNickname } = room.handlePlayerLeave(socket.id);

        if (roomDestroyed) {
          if (typeof (io as any).socketsLeave === 'function') {
            (io as any).socketsLeave(room.id);
          }
          rooms.delete(room.id);
        } else {
          broadcastRoomState(io, room);
          if (departedNickname) {
            emitRoomNotice(io, room.id, 'player_left', departedNickname);
          }
        }

        callback?.({ ok: true });
      }
    );

    socket.on('disconnect', () => {
      for (const [roomId, room] of rooms.entries()) {
        const isPlayer = room.players.some((p) => p !== null && p.id === socket.id);
        const isSpectator = room.spectators.has(socket.id);
        if (isPlayer || isSpectator) {
          socket.leave(room.id);
          const { roomDestroyed, departedNickname } = room.handlePlayerLeave(socket.id);
          if (roomDestroyed) {
            if (typeof (io as any).socketsLeave === 'function') {
              (io as any).socketsLeave(room.id);
            }
            rooms.delete(roomId);
          } else {
            broadcastRoomState(io, room);
            if (departedNickname) {
              emitRoomNotice(io, room.id, 'player_left', departedNickname);
            }
          }
        }
      }
    });
  });

  return { rooms };
}
