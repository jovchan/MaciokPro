import { Server, Socket } from 'socket.io';
import { GameRoom } from './room.js';
import {
  GameMode,
  ClaimActionType,
  Tile,
  RoomTempo,
  RoomNotice,
  RoomNoticeType,
  TurnNudgePayload,
  AdminRoomSummary,
} from '@mahcok/shared';

export function getAdminRoomSummaries(rooms: Map<string, GameRoom>): AdminRoomSummary[] {
  return Array.from(rooms.values())
    .map((room) => room.getAdminSummary())
    .sort((a, b) => a.createdAt - b.createdAt);
}

export function broadcastAdminRooms(
  io: Server,
  rooms: Map<string, GameRoom>,
  adminSockets: Set<string>
): void {
  if (adminSockets.size === 0) return;
  const summaries = getAdminRoomSummaries(rooms);
  for (const adminId of adminSockets) {
    io.to(adminId).emit('ADMIN_ROOMS_UPDATE', summaries);
  }
}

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

export function broadcastRoomState(
  io: Server,
  room: GameRoom,
  onAfterBroadcast?: () => void
): void {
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
  onAfterBroadcast?.();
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
  const lastNudgeAt = new Map<string, number>();
  const NUDGE_COOLDOWN_MS = 2500;
  const adminSockets = new Set<string>();
  const syncRoomState = (room: GameRoom): void => {
    broadcastRoomState(io, room, () => broadcastAdminRooms(io, rooms, adminSockets));
  };

  io.on('connection', (socket: Socket) => {
    socket.on(
      'ADMIN_LOGIN',
      (
        data: { username?: string; password?: string } = {},
        callback?: (res: { ok: boolean; rooms?: AdminRoomSummary[]; error?: string }) => void
      ) => {
        const cb = typeof data === 'function' ? (data as unknown as typeof callback) : callback;
        const payload = typeof data === 'object' && data !== null ? data : {};
        const expectedUsername = process.env.ADMIN_USERNAME || 'admin';
        const expectedPassword = process.env.ADMIN_PASSWORD || 'admin';

        if (
          typeof payload.username !== 'string' ||
          typeof payload.password !== 'string' ||
          payload.username !== expectedUsername ||
          payload.password !== expectedPassword
        ) {
          cb?.({ ok: false, error: 'Invalid username or password' });
          return;
        }

        adminSockets.add(socket.id);
        cb?.({ ok: true, rooms: getAdminRoomSummaries(rooms) });
      }
    );

    socket.on(
      'ADMIN_GET_ROOMS',
      (
        data?: unknown,
        callback?: (res: { ok: boolean; rooms?: AdminRoomSummary[]; error?: string }) => void
      ) => {
        const cb = typeof data === 'function' ? (data as typeof callback) : callback;
        if (!adminSockets.has(socket.id)) {
          cb?.({ ok: false, error: 'Unauthorized' });
          return;
        }
        cb?.({ ok: true, rooms: getAdminRoomSummaries(rooms) });
      }
    );

    socket.on(
      'ADMIN_LOGOUT',
      (data?: unknown, callback?: (res: { ok: boolean }) => void) => {
        const cb = typeof data === 'function' ? (data as typeof callback) : callback;
        adminSockets.delete(socket.id);
        cb?.({ ok: true });
      }
    );

    const handleCreateRoom = (
      data: { mode?: GameMode; nickname?: string; tempo?: RoomTempo; clientId?: string } = {},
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
      room.onSpectatorPromoted = (promotedName) => {
        emitRoomNotice(io, room.id, 'spectator_promoted', promotedName);
      };

      room.addPlayer(socket.id, nickname, data.clientId);
      rooms.set(roomId, room);
      room.onStateChange = () => {
        syncRoomState(room);
      };

      socket.join(roomId);
      syncRoomState(room);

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

        if (typeof clientId === 'string' && clientId.trim()) {
          const rejoinRes = room.rejoinByClientId(socket.id, clientId, nickname?.trim());
          if (rejoinRes.ok) {
            socket.join(room.id);
            syncRoomState(room);
            emitRoomNotice(io, room.id, 'player_reconnected', rejoinRes.nickname || 'Player');
            const specInfo = rejoinRes.isSpectator ? room.spectators.get(socket.id) : undefined;
            const queuePosition = specInfo
              ? specInfo.pureSpectator
                ? 0
                : room.spectatorQueue.indexOf(socket.id) + 1
              : undefined;
            callback?.({
              ok: true,
              roomId: room.id,
              isSpectator: rejoinRes.isSpectator ? true : undefined,
              isPureSpectator: specInfo?.pureSpectator ? true : undefined,
              queuePosition,
            });
            return;
          }
        }

        if (asSpectator === true) {
          const cleanNickname = nickname?.trim() || 'Spectator';
          const queuePosition = room.addSpectator(socket.id, cleanNickname, {
            pureSpectator: true,
            clientId,
          });
          socket.join(room.id);
          syncRoomState(room);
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
          syncRoomState(room);
          emitRoomNotice(io, room.id, 'spectator_joined', cleanNickname);
          callback?.({ ok: true, roomId: room.id, isSpectator: true, queuePosition });
          return;
        }

        const cleanNickname = nickname?.trim() || 'Player';
        const success = room.addPlayer(socket.id, cleanNickname, clientId);
        if (!success) {
          const err = 'Failed to join room';
          socket.emit('ERROR', { message: err });
          callback?.({ ok: false, error: err });
          return;
        }

        socket.join(room.id);
        syncRoomState(room);
        emitRoomNotice(io, room.id, 'player_joined', cleanNickname);
        callback?.({ ok: true, roomId: room.id });
      }
    );

    socket.on(
      'REJOIN_ROOM',
      (
        data: { roomId?: string; clientId?: string; nickname?: string } = {},
        callback?: (res: {
          ok: boolean;
          roomId?: string;
          isSpectator?: boolean;
          error?: string;
        }) => void
      ) => {
        const rawRoomId = typeof data?.roomId === 'string' ? data.roomId.trim().toUpperCase() : '';
        const rawClientId = typeof data?.clientId === 'string' ? data.clientId.trim() : '';

        if (!rawRoomId || !rawClientId) {
          callback?.({ ok: false, error: 'Invalid roomId or clientId' });
          return;
        }

        const room = rooms.get(rawRoomId);
        if (!room) {
          callback?.({ ok: false, error: 'Room not found' });
          return;
        }

        const res = room.rejoinByClientId(socket.id, rawClientId, data.nickname);
        if (!res.ok) {
          callback?.({ ok: false, error: 'Session not found' });
          return;
        }

        socket.join(room.id);
        syncRoomState(room);
        emitRoomNotice(io, room.id, 'player_reconnected', res.nickname || 'Player');
        callback?.({ ok: true, roomId: room.id, isSpectator: res.isSpectator });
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
        syncRoomState(room);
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
          syncRoomState(room);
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

        syncRoomState(room);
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
        syncRoomState(room);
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
        syncRoomState(room);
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
        syncRoomState(room);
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
      'NUDGE_TURN',
      (
        data: { roomId?: string } = {},
        callback?: (res: { ok: boolean; error?: string; cooldownMs?: number }) => void
      ) => {
        const rawRoomId = typeof data?.roomId === 'string' ? data.roomId.trim().toUpperCase() : undefined;
        let room = rawRoomId ? rooms.get(rawRoomId) : undefined;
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

        const activeHuman = room.players.find((p) => p !== null && !p.isBot && p.id === socket.id);
        const spectator = room.spectators.get(socket.id);
        const isMember = Boolean(activeHuman || spectator);
        if (!isMember) {
          callback?.({ ok: false, error: 'Player not in room' });
          return;
        }

        if (room.status !== 'PLAYING' && room.status !== 'CLAIM_PHASE') {
          callback?.({ ok: false, error: 'Game is not active' });
          return;
        }

        const now = Date.now();
        const prev = lastNudgeAt.get(socket.id) ?? 0;
        const elapsed = now - prev;
        if (elapsed < NUDGE_COOLDOWN_MS) {
          callback?.({
            ok: false,
            error: 'Cooldown active',
            cooldownMs: NUDGE_COOLDOWN_MS - elapsed,
          });
          return;
        }

        const fromNickname = activeHuman?.nickname || spectator?.nickname || 'Player';
        const targetSeat = room.currentTurnSeat;
        const targetNickname =
          room.players[targetSeat]?.nickname || `Player ${targetSeat + 1}`;

        lastNudgeAt.set(socket.id, now);

        const payload: TurnNudgePayload = {
          id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
          fromNickname,
          targetSeat,
          targetNickname,
          timestamp: now,
        };

        io.to(room.id).emit('TURN_NUDGE', payload);
        callback?.({ ok: true });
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

        const { roomDestroyed, departedNickname, promotedNickname } = room.handlePlayerLeave(socket.id);

        if (roomDestroyed) {
          if (typeof (io as any).socketsLeave === 'function') {
            (io as any).socketsLeave(room.id);
          }
          rooms.delete(room.id);
          broadcastAdminRooms(io, rooms, adminSockets);
        } else {
          syncRoomState(room);
          if (departedNickname) {
            emitRoomNotice(io, room.id, 'player_left', departedNickname);
          }
          if (promotedNickname) {
            emitRoomNotice(io, room.id, 'spectator_promoted', promotedNickname);
          }
        }

        callback?.({ ok: true });
      }
    );

    socket.on('disconnect', () => {
      lastNudgeAt.delete(socket.id);
      adminSockets.delete(socket.id);
      for (const [roomId, room] of rooms.entries()) {
        const isPlayer = room.players.some((p) => p !== null && !p.isBot && p.id === socket.id);
        const isSpectator = room.spectators.has(socket.id);
        if (isPlayer || isSpectator) {
          socket.leave(room.id);
          const pendingRes = room.handleSocketDisconnect(socket.id, (res) => {
            if (res.roomDestroyed) {
              if (typeof (io as any).socketsLeave === 'function') {
                (io as any).socketsLeave(room.id);
              }
              rooms.delete(roomId);
              broadcastAdminRooms(io, rooms, adminSockets);
            } else {
              syncRoomState(room);
              if (res.departedNickname) {
                emitRoomNotice(io, room.id, 'player_left', res.departedNickname);
              }
              if (res.promotedNickname) {
                emitRoomNotice(io, room.id, 'spectator_promoted', res.promotedNickname);
              }
            }
          });
          if (pendingRes.pending) {
            syncRoomState(room);
            if (pendingRes.nickname) {
              emitRoomNotice(io, room.id, 'player_disconnected', pendingRes.nickname);
            }
          }
        }
      }
    });
  });

  return { rooms };
}
