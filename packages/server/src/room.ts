import {
  Tile,
  GameMode,
  GameStatus,
  PlayerSeat,
  Wind,
  PlayerState,
  PublicTableState,
  PublicPlayerState,
  SpectatorInfo,
  AdminRoomSummary,
  AdminPlayerSummary,
  AdminSpectatorSummary,
  ClaimOptions,
  ClaimActionType,
  RoundResult,
  Meld,
  RoomTempo,
  WINDS,
  generateDeck,
  shuffleDeck,
  sortTiles,
  dealInitialHands,
  canPong,
  canKongFromDiscard,
  getValidChows,
  areTilesMatching,
  checkAutoHu,
  calculateTai,
  botChooseDiscard,
  botChooseClaim,
} from '@mahcok/shared';

export interface GameRoomOptions {
  botDelayMs?: number;
  tempo?: RoomTempo;
}

export interface ServerPlayer extends PlayerState {
  clientId?: string;
}

export class GameRoom {
  public readonly id: string;
  public readonly mode: GameMode;
  public readonly capacity: number;
  public readonly createdAt: number = Date.now();
  public hostId: string | null = null;
  public hostSeat: number = 0;
  public status: GameStatus = 'WAITING_LOBBY';
  public dealerSeat: PlayerSeat = 0;
  public currentTurnSeat: PlayerSeat = 0;
  public tableWind: Wind = 'east';
  public players: (ServerPlayer | null)[] = [];
  public wall: Tile[] = [];
  public hands: Record<number, Tile[]> = {};
  public lastDiscard: Tile | null = null;
  public lastDiscardSeat: PlayerSeat | null = null;
  public roundResult: RoundResult | null = null;
  public tempo: RoomTempo = 'casual';
  public claimSecondsLeft: number = 20;
  public turnSecondsLeft: number = 60;
  public disconnectGraceMs: number = 60_000;

  public eligibleClaimants = new Map<number, ClaimOptions>();
  public pendingClaims = new Map<number, { action: ClaimActionType; tiles?: Tile[] }>();

  public spectators: Map<string, SpectatorInfo> = new Map();
  public spectatorQueue: string[] = [];
  public cheatSockets: Set<string> = new Set();

  public onStateChange?: () => void;
  public onSpectatorPromoted?: (nickname: string) => void;
  public botDelayMs: number;

  private turnInterval: NodeJS.Timeout | null = null;
  private claimInterval: NodeJS.Timeout | null = null;
  private botTimer: NodeJS.Timeout | null = null;
  private roundOverTimer: NodeJS.Timeout | null = null;
  private disconnectTimers: Map<string, ReturnType<typeof setTimeout>> = new Map();

  constructor(
    id: string,
    mode: GameMode = '4P',
    options: GameRoomOptions | RoomTempo = {},
    tempoParam?: RoomTempo
  ) {
    this.id = id;
    this.mode = mode;
    this.capacity = mode === '3P' ? 3 : 4;
    this.players = new Array(this.capacity).fill(null);
    const opts: GameRoomOptions = typeof options === 'string' ? { tempo: options } : options;
    this.botDelayMs = opts.botDelayMs ?? 0;
    this.tempo = tempoParam ?? opts.tempo ?? 'casual';
    this.turnSecondsLeft = this.tempo === 'fast' ? 30 : 60;
    this.claimSecondsLeft = this.tempo === 'fast' ? 10 : 20;
  }

  public get playerCount(): number {
    return this.players.filter((p): p is ServerPlayer => p !== null).length;
  }

  public get isFull(): boolean {
    return this.playerCount === this.capacity;
  }

  public addPlayer(socketId: string, nickname: string, clientId?: string): boolean {
    if (this.isFull) return false;
    const existingIndex = this.players.findIndex((p) => p !== null && p.id === socketId);
    if (existingIndex !== -1) {
      if (clientId && !this.players[existingIndex]!.clientId) {
        this.players[existingIndex]!.clientId = clientId;
      }
      return true;
    }

    const seat = this.players.findIndex((p) => p === null);
    if (seat === -1) return false;

    if (this.hostId === null) {
      this.hostId = socketId;
      this.hostSeat = seat;
    }

    this.players[seat] = {
      id: socketId,
      seat,
      nickname,
      clientId,
      isBot: false,
      hand: [],
      melds: [],
      discards: [],
      winCount: 0,
      isConnected: true,
    };

    this.notifyStateChange();
    return true;
  }

  public addSpectator(
    socketId: string,
    nickname: string,
    options?: { pureSpectator?: boolean; clientId?: string }
  ): number {
    if (this.spectators.has(socketId)) {
      const existing = this.spectators.get(socketId)!;
      return existing.pureSpectator ? 0 : this.spectatorQueue.indexOf(socketId) + 1;
    }
    const info: SpectatorInfo = {
      id: socketId,
      nickname,
      joinedAt: Date.now(),
      pureSpectator: Boolean(options?.pureSpectator),
      clientId: options?.clientId,
      isConnected: true,
    };
    this.spectators.set(socketId, info);
    if (!info.pureSpectator) {
      this.spectatorQueue.push(socketId);
    }
    if (this.status === 'ROUND_OVER') {
      this.checkRoundOverAutoAdvance();
    }
    this.notifyStateChange();
    return info.pureSpectator ? 0 : this.spectatorQueue.length;
  }

  public setCheatVision(socketId: string, enabled: boolean): void {
    if (enabled) {
      this.cheatSockets.add(socketId);
    } else {
      this.cheatSockets.delete(socketId);
    }
  }

  public removeSpectator(socketId: string): void {
    this.clearDisconnectTimer(socketId);
    const existed = this.spectators.delete(socketId);
    this.spectatorQueue = this.spectatorQueue.filter((id) => id !== socketId);
    this.cheatSockets.delete(socketId);
    if (existed) {
      this.notifyStateChange();
    }
  }

  public removePlayer(socketId: string): void {
    this.clearDisconnectTimer(socketId);
    this.cheatSockets.delete(socketId);
    const seat = this.players.findIndex((p) => p !== null && p.id === socketId);
    if (seat === -1) return;

    if (this.status === 'WAITING_LOBBY') {
      this.players[seat] = null;
    } else {
      const p = this.players[seat]!;
      p.isConnected = false;
    }
    this.notifyStateChange();
  }

  public clearDisconnectTimer(socketId: string): void {
    const timer = this.disconnectTimers.get(socketId);
    if (timer) {
      clearTimeout(timer);
      this.disconnectTimers.delete(socketId);
    }
  }

  private hasActiveHumans(): boolean {
    return this.players.some((p) =>
      Boolean(p && !p.isBot && (p.isConnected || this.disconnectTimers.has(p.id)))
    );
  }

  public handleSocketDisconnect(
    socketId: string,
    onExpired?: (result: {
      roomDestroyed: boolean;
      migratedHostId?: string;
      departedNickname?: string;
      promotedNickname?: string;
    }) => void
  ): { pending: boolean; nickname?: string; isSpectator?: boolean } {
    const player = this.players.find(
      (p): p is ServerPlayer => p !== null && !p.isBot && p.id === socketId
    );
    const spectator = this.spectators.get(socketId);

    if (!player && !spectator) {
      return { pending: false };
    }

    let nickname: string;
    let isSpectator: boolean;

    if (player) {
      player.isConnected = false;
      nickname = player.nickname;
      isSpectator = false;
    } else {
      spectator!.isConnected = false;
      nickname = spectator!.nickname;
      isSpectator = true;
    }

    this.clearDisconnectTimer(socketId);
    const timer = setTimeout(() => {
      this.disconnectTimers.delete(socketId);
      const res = this.handlePlayerLeave(socketId);
      onExpired?.(res);
    }, this.disconnectGraceMs);
    this.disconnectTimers.set(socketId, timer);

    this.notifyStateChange();
    return { pending: true, nickname, isSpectator };
  }

  public rejoinByClientId(
    newSocketId: string,
    clientId: string,
    nickname?: string
  ): { ok: boolean; isSpectator?: boolean; seat?: number; nickname?: string; oldSocketId?: string } {
    const trimmedClientId = typeof clientId === 'string' ? clientId.trim() : '';
    if (!trimmedClientId) {
      return { ok: false };
    }

    const trimmedNickname = typeof nickname === 'string' ? nickname.trim() : '';

    // 1. Search active human seated players
    const seatedPlayer = this.players.find(
      (p): p is ServerPlayer => p !== null && !p.isBot && p.clientId === trimmedClientId
    );
    if (seatedPlayer) {
      const oldSocketId = seatedPlayer.id;
      this.clearDisconnectTimer(oldSocketId);
      seatedPlayer.id = newSocketId;
      seatedPlayer.isConnected = true;
      if (trimmedNickname) {
        seatedPlayer.nickname = trimmedNickname;
      }
      if (this.hostId === oldSocketId) {
        this.hostId = newSocketId;
      }
      if (this.cheatSockets.has(oldSocketId)) {
        this.cheatSockets.delete(oldSocketId);
        this.cheatSockets.add(newSocketId);
      }
      this.notifyStateChange();
      return {
        ok: true,
        isSpectator: false,
        seat: seatedPlayer.seat,
        nickname: seatedPlayer.nickname,
        oldSocketId,
      };
    }

    // 2. Search spectators
    let matchedSpectator: SpectatorInfo | undefined;
    for (const spec of this.spectators.values()) {
      if (spec.clientId === trimmedClientId) {
        matchedSpectator = spec;
        break;
      }
    }
    if (matchedSpectator) {
      const oldSocketId = matchedSpectator.id;
      this.clearDisconnectTimer(oldSocketId);
      if (oldSocketId !== newSocketId) {
        this.spectators.delete(oldSocketId);
        matchedSpectator.id = newSocketId;
        this.spectators.set(newSocketId, matchedSpectator);
      }
      matchedSpectator.isConnected = true;
      if (trimmedNickname) {
        matchedSpectator.nickname = trimmedNickname;
      }
      const queueIdx = this.spectatorQueue.indexOf(oldSocketId);
      if (queueIdx !== -1) {
        this.spectatorQueue[queueIdx] = newSocketId;
      }
      if (this.hostId === oldSocketId) {
        this.hostId = newSocketId;
      }
      if (this.cheatSockets.has(oldSocketId)) {
        this.cheatSockets.delete(oldSocketId);
        this.cheatSockets.add(newSocketId);
      }
      this.notifyStateChange();
      return {
        ok: true,
        isSpectator: true,
        nickname: matchedSpectator.nickname,
        oldSocketId,
      };
    }

    return { ok: false };
  }

  public migrateHost(previousHostId?: string): string | null {
    const prevId = previousHostId ?? this.hostId;
    const nextHuman =
      this.players.find(
        (p): p is ServerPlayer => Boolean(p && !p.isBot && p.isConnected && p.id !== prevId)
      ) ??
      this.players.find(
        (p): p is ServerPlayer =>
          Boolean(p && !p.isBot && this.disconnectTimers.has(p.id) && p.id !== prevId)
      );
    if (nextHuman) {
      this.hostId = nextHuman.id;
      this.hostSeat = nextHuman.seat;
      return nextHuman.id;
    }
    if (this.spectatorQueue.length > 0) {
      const nextSpectatorId = this.spectatorQueue[0];
      this.hostId = nextSpectatorId;
      this.hostSeat = -1;
      return nextSpectatorId;
    }
    this.hostId = null;
    return null;
  }

  public startBotTurn(seat: number = this.currentTurnSeat): void {
    this.clearTurnTimer();
    this.triggerBotTurn(seat);
  }

  public handlePlayerLeave(socketId: string): {
    roomDestroyed: boolean;
    migratedHostId?: string;
    departedNickname?: string;
    promotedNickname?: string;
  } {
    this.clearDisconnectTimer(socketId);
    this.cheatSockets.delete(socketId);
    const seat = this.players.findIndex((p) => p !== null && p.id === socketId);
    const wasHost = this.hostId === socketId;
    let migratedHostId: string | undefined;

    if (seat === -1) {
      if (this.spectators.has(socketId)) {
        const departedNickname = this.spectators.get(socketId)?.nickname;
        this.removeSpectator(socketId);
        if (wasHost) {
          migratedHostId = this.migrateHost(socketId) ?? undefined;
        }
        const hasHumans = this.hasActiveHumans();
        const hasSpectators = this.spectators.size > 0;
        if (!hasHumans && !hasSpectators) {
          this.destroy();
          return { roomDestroyed: true, departedNickname };
        }
        return { roomDestroyed: false, migratedHostId, departedNickname };
      }
      return { roomDestroyed: false };
    }

    const player = this.players[seat]!;
    const departedNickname = player.nickname;

    if (this.status === 'WAITING_LOBBY') {
      this.players[seat] = null;
      let promotedNickname: string | undefined;
      if (this.spectatorQueue.length > 0) {
        const nextSpectatorId = this.spectatorQueue.shift()!;
        const spectatorInfo = this.spectators.get(nextSpectatorId);
        if (spectatorInfo) {
          this.players[seat] = {
            id: nextSpectatorId,
            seat,
            nickname: spectatorInfo.nickname,
            clientId: spectatorInfo.clientId,
            isBot: false,
            hand: [],
            melds: [],
            discards: [],
            winCount: 0,
            isConnected: spectatorInfo.isConnected ?? true,
          };
          this.spectators.delete(nextSpectatorId);
          promotedNickname = spectatorInfo.nickname;
        }
      }
      if (wasHost) {
        migratedHostId = this.migrateHost(socketId) ?? undefined;
      }
      const hasHumans = this.hasActiveHumans();
      const hasSpectators = this.spectators.size > 0;
      if (!hasHumans && !hasSpectators) {
        this.destroy();
        return { roomDestroyed: true, departedNickname };
      }
      this.notifyStateChange();
      return { roomDestroyed: false, migratedHostId, departedNickname, promotedNickname };
    } else {
      // Active game (status !== 'WAITING_LOBBY')
      player.isBot = true;
      player.isConnected = true;
      player.clientId = undefined;
      player.nickname = player.nickname.startsWith('Bot (') ? player.nickname : `Bot (${player.nickname})`;

      if (wasHost) {
        migratedHostId = this.migrateHost(socketId) ?? undefined;
      }

      const hasHumans = this.hasActiveHumans();
      const hasSpectators = this.spectators.size > 0;
      if (!hasHumans && !hasSpectators) {
        this.destroy();
        return { roomDestroyed: true, departedNickname };
      }

      if (this.status === 'ROUND_OVER') {
        this.checkRoundOverAutoAdvance();
      }

      if (this.currentTurnSeat === player.seat && this.status === 'PLAYING') {
        this.startBotTurn(player.seat);
      }

      if (this.status === 'CLAIM_PHASE' && this.eligibleClaimants.has(player.seat)) {
        if (!this.pendingClaims.has(player.seat)) {
          if (this.lastDiscard) {
            const options = this.eligibleClaimants.get(player.seat)!;
            const action = botChooseClaim(player.hand, this.lastDiscard, options);
            if (this.botDelayMs === 0) {
              this.applyBotClaim(player.seat, action);
            } else {
              this.botTimer = setTimeout(() => {
                this.applyBotClaim(player.seat, action);
              }, this.botDelayMs);
            }
          } else {
            this.onClaimAction(player.seat, 'pass');
          }
        }
      }

      this.notifyStateChange();
      return { roomDestroyed: false, migratedHostId, departedNickname };
    }
  }

  public fillWithBots(): void {
    for (let seat = 0; seat < this.capacity; seat++) {
      if (this.players[seat] === null) {
        this.players[seat] = {
          id: `bot-${seat}-${this.id}`,
          seat,
          nickname: `Bot ${seat}`,
          isBot: true,
          hand: [],
          melds: [],
          discards: [],
          winCount: 0,
          isConnected: true,
        };
      }
    }
    this.notifyStateChange();
  }

  public startGame(): void {
    if (!this.isFull) {
      throw new Error('Cannot start game until room is full');
    }

    const deck = shuffleDeck(generateDeck(this.mode));
    const dealResult = dealInitialHands(deck, this.capacity as 3 | 4, this.dealerSeat);

    this.hands = dealResult.hands;
    for (let seat = 0; seat < this.capacity; seat++) {
      this.players[seat]!.hand = [...this.hands[seat]];
      this.players[seat]!.melds = [];
      this.players[seat]!.discards = [];
    }

    this.wall = dealResult.wall;
    this.status = 'PLAYING';
    this.currentTurnSeat = this.dealerSeat;
    this.lastDiscard = null;
    this.lastDiscardSeat = null;
    this.roundResult = null;
    this.eligibleClaimants.clear();
    this.pendingClaims.clear();

    // Check Auto-Hu on initial deal for dealer (Tian Hu)
    const dealer = this.players[this.dealerSeat]!;
    if (checkAutoHu(dealer.hand, dealer.melds, null, true)) {
      this.endRoundWithWin(
        this.dealerSeat,
        undefined,
        dealer.hand[dealer.hand.length - 1],
        true
      );
      this.notifyStateChange();
      return;
    }

    if (dealer.isBot) {
      this.triggerBotTurn(this.dealerSeat);
    } else {
      this.startTurnTimer();
    }

    this.notifyStateChange();
  }

  public getSeatWind(seat: number): Wind {
    const windIdx = ((seat - this.dealerSeat) % this.capacity + this.capacity) % this.capacity;
    return WINDS[windIdx];
  }

  public resolveSimultaneousHu(
    winnerSeats: number[],
    discarderSeat: number,
    totalSeats: number = this.capacity
  ): number {
    let bestSeat = winnerSeats[0];
    let minDistance = ((bestSeat - discarderSeat) % totalSeats + totalSeats) % totalSeats;
    if (minDistance === 0) minDistance = totalSeats;

    for (let i = 1; i < winnerSeats.length; i++) {
      const seat = winnerSeats[i];
      let dist = ((seat - discarderSeat) % totalSeats + totalSeats) % totalSeats;
      if (dist === 0) dist = totalSeats;
      if (dist < minDistance) {
        minDistance = dist;
        bestSeat = seat;
      }
    }
    return bestSeat;
  }

  public onTurnDiscard(seat: number, tileId: string): void {
    if (this.status !== 'PLAYING' || this.currentTurnSeat !== seat) {
      return;
    }
    this.clearTurnTimer();

    const player = this.players[seat];
    if (!player) return;

    const tileIdx = player.hand.findIndex((t) => t.id === tileId);
    if (tileIdx === -1) return;

    const [discardedTile] = player.hand.splice(tileIdx, 1);
    this.hands[seat] = player.hand;
    player.discards.push(discardedTile);

    this.lastDiscard = discardedTile;
    this.lastDiscardSeat = seat;

    // 1. Evaluate claims (Hu, Pong, Kong, Chow) for all other players
    this.eligibleClaimants.clear();
    this.pendingClaims.clear();

    const isWallEmpty = this.wall.length === 0;

    for (let s = 0; s < this.capacity; s++) {
      if (s === seat || !this.players[s]) continue;
      const opponent = this.players[s]!;
      const hasHu = checkAutoHu(opponent.hand, opponent.melds, discardedTile, false);
      const hasPong = !isWallEmpty && canPong(opponent.hand, discardedTile);
      const hasKong = !isWallEmpty && canKongFromDiscard(opponent.hand, discardedTile);
      const isLeft = s === (seat + 1) % this.capacity;
      const validChows = !isWallEmpty ? getValidChows(opponent.hand, discardedTile, isLeft, this.mode) : [];

      if (hasHu || hasPong || hasKong || validChows.length > 0) {
        this.eligibleClaimants.set(s, {
          canHu: hasHu,
          canPong: hasPong,
          canKong: hasKong,
          canChow: validChows.length > 0,
          validChows,
        });
      }
    }

    // If wall is exhausted and no player can Hu, round ends in Huang Zhuang (draw)
    const anyHu = Array.from(this.eligibleClaimants.values()).some((o) => o.canHu);
    if (isWallEmpty && !anyHu) {
      this.status = 'ROUND_OVER';
      this.roundResult = { isDraw: true };
      this.checkRoundOverAutoAdvance();
      this.notifyStateChange();
      return;
    }

    // 2. Smart Auto-Pass vs Targeted Claim Phase
    if (this.eligibleClaimants.size === 0) {
      this.advanceTurnAfterDiscard();
    } else {
      this.status = 'CLAIM_PHASE';
      this.claimSecondsLeft = this.tempo === 'fast' ? 10 : 20;
      this.startClaimTimer();
      this.processBotClaims();
    }

    this.notifyStateChange();
  }

  public onClaimAction(seat: number, action: ClaimActionType, tiles?: Tile[]): void {
    if (this.status !== 'CLAIM_PHASE') return;
    const options = this.eligibleClaimants.get(seat);
    if (!options) return;

    // Reject or ignore actions if the seat is not eligible for them
    if (action === 'hu' && !options.canHu) return;
    if (action === 'pong' && !options.canPong) return;
    if (action === 'kong' && !options.canKong) return;
    if (action === 'chow' && !options.canChow) return;

    if (action === 'hu') {
      const player = this.players[seat];
      if (
        !player ||
        !this.lastDiscard ||
        !checkAutoHu(player.hand, player.melds, this.lastDiscard, false)
      ) {
        return;
      }
      this.pendingClaims.set(seat, { action: 'hu' });
      // If there are other claimants eligible for Hu who haven't submitted yet, wait for them
      const otherHuPending = Array.from(this.eligibleClaimants.entries()).some(
        ([s, opt]) => s !== seat && opt.canHu && !this.pendingClaims.has(s)
      );
      if (!otherHuPending) {
        this.resolvePendingClaims();
      }
      return;
    }

    if (action === 'kong' || action === 'pong') {
      this.pendingClaims.set(seat, { action, tiles });
      // If any claimant can Hu and has not submitted yet, wait
      const huPending = Array.from(this.eligibleClaimants.entries()).some(
        ([s, opt]) => opt.canHu && !this.pendingClaims.has(s)
      );
      if (!huPending) {
        this.resolvePendingClaims();
      }
      return;
    }

    if (action === 'chow') {
      const validChows = options.validChows ?? [];
      // Validate chosen tiles if specified
      if (tiles && tiles.length === 2) {
        const isValidPair = validChows.some((pair) => {
          return (
            pair.length === 2 &&
            ((pair[0].id === tiles[0].id && pair[1].id === tiles[1].id) ||
              (pair[0].id === tiles[1].id && pair[1].id === tiles[0].id))
          );
        });
        if (!isValidPair) return;
      }
    }

    this.pendingClaims.set(seat, { action, tiles });

    // If any claimant chose 'hu', check if all Hu-eligible claimants have submitted
    const hasAnyHuClaim = Array.from(this.pendingClaims.values()).some((c) => c.action === 'hu');
    if (hasAnyHuClaim) {
      const remainingHuClaimants = Array.from(this.eligibleClaimants.entries()).some(
        ([s, opt]) => opt.canHu && !this.pendingClaims.has(s)
      );
      if (!remainingHuClaimants) {
        this.resolvePendingClaims();
        return;
      }
    }

    // Check if all eligible claimants have submitted their decision
    if (this.pendingClaims.size === this.eligibleClaimants.size) {
      this.resolvePendingClaims();
    }
  }

  private resolvePendingClaims(): void {
    this.clearClaimTimer();

    // Priority 1: Hu
    const huClaimants = Array.from(this.pendingClaims.entries()).filter(
      ([_, c]) => c.action === 'hu'
    );
    if (huClaimants.length > 0) {
      const winnerSeats = huClaimants.map(([s]) => s);
      const winnerSeat =
        winnerSeats.length === 1
          ? winnerSeats[0]
          : this.resolveSimultaneousHu(winnerSeats, this.lastDiscardSeat ?? 0, this.capacity);
      this.endRoundWithWin(
        winnerSeat,
        this.lastDiscardSeat ?? undefined,
        this.lastDiscard ?? undefined,
        false
      );
      this.notifyStateChange();
      return;
    }

    // Priority 2: Kong
    const kongClaimant = Array.from(this.pendingClaims.entries()).find(
      ([_, c]) => c.action === 'kong'
    );
    if (kongClaimant) {
      this.executeKong(kongClaimant[0]);
      this.notifyStateChange();
      return;
    }

    // Priority 3: Pong
    const pongClaimant = Array.from(this.pendingClaims.entries()).find(
      ([_, c]) => c.action === 'pong'
    );
    if (pongClaimant) {
      this.executePong(pongClaimant[0]);
      this.notifyStateChange();
      return;
    }

    // Priority 4: Chow
    const chowClaimant = Array.from(this.pendingClaims.entries()).find(
      ([_, c]) => c.action === 'chow'
    );
    if (chowClaimant) {
      this.executeChow(chowClaimant[0], chowClaimant[1].tiles);
      this.notifyStateChange();
      return;
    }

    // Priority 5: Everyone passed
    this.advanceTurnAfterDiscard();
  }

  private advanceTurnAfterDiscard(): void {
    this.clearClaimTimer();
    this.eligibleClaimants.clear();
    this.pendingClaims.clear();

    if (this.wall.length === 0) {
      this.status = 'ROUND_OVER';
      this.roundResult = { isDraw: true };
      this.checkRoundOverAutoAdvance();
      this.notifyStateChange();
      return;
    }

    const nextSeat = ((this.lastDiscardSeat ?? this.currentTurnSeat) + 1) % this.capacity;
    this.currentTurnSeat = nextSeat;
    this.status = 'PLAYING';

    const player = this.players[nextSeat];
    if (!player) return;

    // Draw tile from wall
    const drawnTile = this.wall.shift()!;
    player.hand.push(drawnTile);
    this.hands[nextSeat] = player.hand;

    // Check Auto-Hu (Tsumo) for drawing player
    if (checkAutoHu(player.hand, player.melds, drawnTile, true)) {
      this.endRoundWithWin(nextSeat, undefined, drawnTile, true);
      this.notifyStateChange();
      return;
    }

    if (player.isBot) {
      this.triggerBotTurn(nextSeat);
    } else {
      this.startTurnTimer();
    }

    this.notifyStateChange();
  }

  private executePong(seat: number): void {
    const player = this.players[seat];
    if (!player || !this.lastDiscard) return;
    const options = this.eligibleClaimants.get(seat);
    if (!options?.canPong) return;

    const discardTile = this.lastDiscard;
    const discarderSeat = this.lastDiscardSeat ?? undefined;

    if (discarderSeat !== undefined && this.players[discarderSeat]) {
      const dPlayer = this.players[discarderSeat]!;
      for (let i = dPlayer.discards.length - 1; i >= 0; i--) {
        if (dPlayer.discards[i].id === discardTile.id) {
          dPlayer.discards.splice(i, 1);
          break;
        }
      }
    }

    const matchingIndices: number[] = [];
    for (let i = 0; i < player.hand.length && matchingIndices.length < 2; i++) {
      if (areTilesMatching(player.hand[i], discardTile)) {
        matchingIndices.push(i);
      }
    }

    if (matchingIndices.length < 2) return;

    matchingIndices.sort((a, b) => b - a);
    const meldedHandTiles: Tile[] = [];
    for (const idx of matchingIndices) {
      meldedHandTiles.push(player.hand.splice(idx, 1)[0]);
    }

    const meld: Meld = {
      type: 'pong',
      tiles: [meldedHandTiles[0], meldedHandTiles[1], discardTile],
      sourceSeat: discarderSeat,
      isConcealed: false,
    };
    player.melds.push(meld);
    this.hands[seat] = player.hand;

    this.lastDiscard = null;
    this.lastDiscardSeat = null;
    this.status = 'PLAYING';
    this.currentTurnSeat = seat;

    if (player.isBot) {
      this.triggerBotTurn(seat);
    } else {
      this.startTurnTimer();
    }
  }

  private executeKong(seat: number): void {
    const player = this.players[seat];
    if (!player || !this.lastDiscard) return;
    const options = this.eligibleClaimants.get(seat);
    if (!options?.canKong) return;

    const discardTile = this.lastDiscard;
    const discarderSeat = this.lastDiscardSeat ?? undefined;

    if (discarderSeat !== undefined && this.players[discarderSeat]) {
      const dPlayer = this.players[discarderSeat]!;
      for (let i = dPlayer.discards.length - 1; i >= 0; i--) {
        if (dPlayer.discards[i].id === discardTile.id) {
          dPlayer.discards.splice(i, 1);
          break;
        }
      }
    }

    const matchingIndices: number[] = [];
    for (let i = 0; i < player.hand.length && matchingIndices.length < 3; i++) {
      if (areTilesMatching(player.hand[i], discardTile)) {
        matchingIndices.push(i);
      }
    }

    if (matchingIndices.length < 3) return;

    matchingIndices.sort((a, b) => b - a);
    const meldedHandTiles: Tile[] = [];
    for (const idx of matchingIndices) {
      meldedHandTiles.push(player.hand.splice(idx, 1)[0]);
    }

    const meld: Meld = {
      type: 'kong',
      tiles: [...meldedHandTiles, discardTile],
      sourceSeat: discarderSeat,
      isConcealed: false,
    };
    player.melds.push(meld);

    this.lastDiscard = null;
    this.lastDiscardSeat = null;

    if (this.wall.length === 0) {
      this.status = 'ROUND_OVER';
      this.roundResult = { isDraw: true };
      this.checkRoundOverAutoAdvance();
      return;
    }

    const replacementTile = this.wall.pop()!;
    player.hand.push(replacementTile);
    this.hands[seat] = player.hand;

    if (checkAutoHu(player.hand, player.melds, replacementTile, true)) {
      this.endRoundWithWin(seat, undefined, replacementTile, true);
      return;
    }

    this.status = 'PLAYING';
    this.currentTurnSeat = seat;

    if (player.isBot) {
      this.triggerBotTurn(seat);
    } else {
      this.startTurnTimer();
    }
  }

  private executeChow(seat: number, chosenTiles?: Tile[]): void {
    const player = this.players[seat];
    if (!player || !this.lastDiscard) return;
    const options = this.eligibleClaimants.get(seat);
    const validChows = options?.validChows ?? [];
    if (!options?.canChow || validChows.length === 0) return;

    let tilesToUse: Tile[] = [];
    if (chosenTiles && chosenTiles.length === 2) {
      const isValidPair = validChows.some((pair) => {
        return (
          pair.length === 2 &&
          ((pair[0].id === chosenTiles[0].id && pair[1].id === chosenTiles[1].id) ||
            (pair[0].id === chosenTiles[1].id && pair[1].id === chosenTiles[0].id))
        );
      });
      if (!isValidPair) return;
      tilesToUse = chosenTiles;
    } else {
      tilesToUse = validChows[0];
    }

    if (tilesToUse.length !== 2) return;

    const idx1 = player.hand.findIndex((h) => h.id === tilesToUse[0].id);
    const idx2 = player.hand.findIndex(
      (h) => h.id === tilesToUse[1].id && h.id !== tilesToUse[0].id
    );
    if (idx1 === -1 || idx2 === -1) return;

    const discardTile = this.lastDiscard;
    const discarderSeat = this.lastDiscardSeat ?? undefined;

    if (discarderSeat !== undefined && this.players[discarderSeat]) {
      const dPlayer = this.players[discarderSeat]!;
      for (let i = dPlayer.discards.length - 1; i >= 0; i--) {
        if (dPlayer.discards[i].id === discardTile.id) {
          dPlayer.discards.splice(i, 1);
          break;
        }
      }
    }

    for (const t of tilesToUse) {
      const idx = player.hand.findIndex((h) => h.id === t.id);
      if (idx !== -1) {
        player.hand.splice(idx, 1);
      }
    }

    const meldTiles = [...tilesToUse, discardTile].sort((a, b) => {
      const valA = typeof a.value === 'number' ? a.value : 0;
      const valB = typeof b.value === 'number' ? b.value : 0;
      return valA - valB;
    });

    const meld: Meld = {
      type: 'chow',
      tiles: meldTiles,
      sourceSeat: discarderSeat,
      isConcealed: false,
    };
    player.melds.push(meld);
    this.hands[seat] = player.hand;

    this.lastDiscard = null;
    this.lastDiscardSeat = null;
    this.status = 'PLAYING';
    this.currentTurnSeat = seat;

    if (player.isBot) {
      this.triggerBotTurn(seat);
    } else {
      this.startTurnTimer();
    }
  }

  public declareConcealedKong(seat: number, tileSample: Tile): boolean {
    if (this.status !== 'PLAYING' || this.currentTurnSeat !== seat) return false;
    const player = this.players[seat];
    if (!player) return false;

    const matching = player.hand.filter((t) => areTilesMatching(t, tileSample));
    if (matching.length < 4) return false;

    player.hand = player.hand.filter((t) => !areTilesMatching(t, tileSample));

    const meld: Meld = {
      type: 'kong',
      tiles: matching.slice(0, 4),
      isConcealed: true,
    };
    player.melds.push(meld);

    if (this.wall.length === 0) {
      this.status = 'ROUND_OVER';
      this.roundResult = { isDraw: true };
      this.checkRoundOverAutoAdvance();
      this.notifyStateChange();
      return true;
    }

    const replacement = this.wall.pop()!;
    player.hand.push(replacement);
    this.hands[seat] = player.hand;

    if (checkAutoHu(player.hand, player.melds, replacement, true)) {
      this.endRoundWithWin(seat, undefined, replacement, true);
      this.notifyStateChange();
      return true;
    }

    if (player.isBot) {
      this.triggerBotTurn(seat);
    } else {
      this.startTurnTimer();
    }

    this.notifyStateChange();
    return true;
  }

  public declarePromotedKong(seat: number, tileId: string): boolean {
    if (this.status !== 'PLAYING' || this.currentTurnSeat !== seat) return false;
    const player = this.players[seat];
    if (!player) return false;

    const tileIdx = player.hand.findIndex((t) => t.id === tileId);
    if (tileIdx === -1) return false;
    const tile = player.hand[tileIdx];

    const targetMeld = player.melds.find(
      (m) =>
        m.type === 'pong' &&
        !m.isConcealed &&
        m.tiles.length >= 3 &&
        areTilesMatching(m.tiles[0], tile)
    );
    if (!targetMeld) return false;

    player.hand.splice(tileIdx, 1);
    targetMeld.type = 'kong';
    targetMeld.tiles.push(tile);

    if (this.wall.length === 0) {
      this.status = 'ROUND_OVER';
      this.roundResult = { isDraw: true };
      this.checkRoundOverAutoAdvance();
      this.notifyStateChange();
      return true;
    }

    const replacement = this.wall.pop()!;
    player.hand.push(replacement);
    this.hands[seat] = player.hand;

    if (checkAutoHu(player.hand, player.melds, replacement, true)) {
      this.endRoundWithWin(seat, undefined, replacement, true);
      this.notifyStateChange();
      return true;
    }

    if (player.isBot) {
      this.triggerBotTurn(seat);
    } else {
      this.startTurnTimer();
    }

    this.notifyStateChange();
    return true;
  }

  private endRoundWithWin(
    winnerSeat: number,
    discarderSeat?: number,
    winningTile?: Tile,
    isTsumo: boolean = false
  ): void {
    this.clearTurnTimer();
    this.clearClaimTimer();
    this.status = 'ROUND_OVER';

    const winner = this.players[winnerSeat]!;
    winner.winCount += 1;

    const actualWinningTile =
      winningTile ?? (winner.hand.length > 0 ? winner.hand[winner.hand.length - 1] : undefined);

    const concealedTiles = [...winner.hand];
    if (actualWinningTile && !concealedTiles.some((t) => t.id === actualWinningTile.id)) {
      concealedTiles.push(actualWinningTile);
    }
    const sortedConcealed = sortTiles(concealedTiles);
    const winningMelds: Meld[] = winner.melds.map((m) => ({
      ...m,
      tiles: [...m.tiles],
    }));

    const seatWind = this.getSeatWind(winnerSeat);
    const taiBreakdown = calculateTai({
      hand: winner.hand,
      melds: winner.melds,
      winningTile: actualWinningTile ?? winner.hand[winner.hand.length - 1],
      isTsumo,
      seatWind,
      tableWind: this.tableWind,
    });

    this.roundResult = {
      isDraw: false,
      winnerSeat,
      winnerNickname: winner.nickname,
      discarderSeat,
      winningTile: actualWinningTile,
      winningHand: sortedConcealed,
      winningMelds,
      isTsumo,
      taiBreakdown,
    };
    this.checkRoundOverAutoAdvance();
  }

  public nextRound(): string[] {
    if (this.status !== 'ROUND_OVER') return [];

    this.clearRoundOverTimer();

    const promotedNicknames: string[] = [];

    // Check if any seats in this.players are bots and promote queued spectators
    for (let seat = 0; seat < this.capacity; seat++) {
      const player = this.players[seat];
      if (player && player.isBot && this.spectatorQueue.length > 0) {
        const nextSpectatorId = this.spectatorQueue.shift()!;
        const spectatorInfo = this.spectators.get(nextSpectatorId);
        if (spectatorInfo) {
          player.id = nextSpectatorId;
          player.nickname = spectatorInfo.nickname;
          player.clientId = spectatorInfo.clientId;
          player.isBot = false;
          player.isConnected = spectatorInfo.isConnected ?? true;
          player.winCount = 0;
          this.spectators.delete(nextSpectatorId);
          promotedNicknames.push(spectatorInfo.nickname);
        }
      }
    }

    // If no human host exists among seated players, re-run migrateHost()
    const hostPlayer = this.players.find(
      (p) => p && !p.isBot && p.isConnected && p.id === this.hostId
    );
    if (hostPlayer) {
      this.hostSeat = hostPlayer.seat;
    } else {
      this.migrateHost();
    }

    const isDealerWin =
      !this.roundResult?.isDraw && this.roundResult?.winnerSeat === this.dealerSeat;
    if (!isDealerWin) {
      this.dealerSeat = (this.dealerSeat + 1) % this.capacity;
    }

    for (const player of this.players) {
      if (player) {
        player.hand = [];
        player.melds = [];
        player.discards = [];
      }
    }

    this.wall = [];
    this.hands = {};
    this.lastDiscard = null;
    this.lastDiscardSeat = null;
    this.roundResult = null;
    this.eligibleClaimants.clear();
    this.pendingClaims.clear();

    this.startGame();
    return promotedNicknames;
  }

  public getSanitizedState(socketId?: string): PublicTableState {
    const isSpectator = Boolean(
      socketId && (this.spectators.has(socketId) || socketId === '__spectator__')
    );
    const isPureSpectator = Boolean(socketId && this.spectators.get(socketId)?.pureSpectator);
    const hasCheatVision = Boolean(socketId && this.cheatSockets.has(socketId));
    const me = (!isSpectator && socketId)
      ? this.players.find((p) => p !== null && p.id === socketId)
      : undefined;

    const mySeat = me ? me.seat : undefined;
    const myHand = isSpectator ? [] : (me ? [...me.hand] : undefined);
    const myMelds = me ? [...me.melds] : undefined;
    const myDiscards = me ? [...me.discards] : undefined;

    let openHands: Record<number, Tile[]> | undefined = undefined;
    let spectatorQueuePosition: number | undefined = undefined;

    if (isSpectator || hasCheatVision) {
      openHands = {};
      for (let s = 0; s < this.capacity; s++) {
        const p = this.players[s];
        if (p) {
          openHands[s] = [...p.hand];
        }
      }
      if (!isPureSpectator && isSpectator && socketId && this.spectators.has(socketId)) {
        spectatorQueuePosition = this.spectatorQueue.indexOf(socketId) + 1;
      }
    }

    const opponents: PublicPlayerState[] = [];
    for (const p of this.players) {
      if (!p) continue;
      if (mySeat !== undefined && p.seat === mySeat) continue;
      opponents.push({
        seat: p.seat,
        nickname: p.nickname,
        isBot: p.isBot,
        tileCount: p.hand.length,
        melds: p.melds,
        discards: p.discards,
        winCount: p.winCount,
        isConnected: p.isConnected,
      });
    }

    const state: PublicTableState = {
      roomId: this.id,
      mode: this.mode,
      status: this.status,
      dealerSeat: this.dealerSeat,
      hostSeat: this.hostSeat,
      currentTurnSeat: this.currentTurnSeat,
      tableWind: this.tableWind,
      wallCount: this.wall.length,
      lastDiscard: this.lastDiscard,
      lastDiscardSeat: this.lastDiscardSeat,
      mySeat,
      myHand,
      myMelds,
      myDiscards,
      opponents,
      claimSecondsLeft: this.status === 'CLAIM_PHASE' ? this.claimSecondsLeft : undefined,
      turnSecondsLeft: this.status === 'PLAYING' ? this.turnSecondsLeft : undefined,
      roomTempo: this.tempo,
      maxTurnSeconds: this.tempo === 'fast' ? 30 : 60,
      maxClaimSeconds: this.tempo === 'fast' ? 10 : 20,
      claimOptions:
        !isSpectator && mySeat !== undefined && this.status === 'CLAIM_PHASE'
          ? this.eligibleClaimants.get(mySeat) ?? null
          : null,
      roundResult: this.roundResult,
      isSpectator: isSpectator ? true : false,
      isPureSpectator: isPureSpectator ? true : undefined,
      spectatorQueuePosition,
      openHands,
    };

    return state;
  }

  public getAdminSummary(): AdminRoomSummary {
    const players: AdminPlayerSummary[] = [];
    let onlineHumanCount = 0;

    for (let seat = 0; seat < this.capacity; seat++) {
      const p = this.players[seat];
      if (!p) continue;
      const isConnected = Boolean(p.isConnected);
      if (!p.isBot && isConnected) {
        onlineHumanCount += 1;
      }
      players.push({
        seat: p.seat,
        nickname: p.nickname,
        isBot: p.isBot,
        isConnected,
        isHost: p.seat === this.hostSeat && !p.isBot,
      });
    }

    const spectators: AdminSpectatorSummary[] = [];
    for (const s of this.spectators.values()) {
      const isPureSpectator = Boolean(s.pureSpectator);
      const queueIdx = isPureSpectator ? -1 : this.spectatorQueue.indexOf(s.id);
      spectators.push({
        nickname: s.nickname,
        isPureSpectator,
        isConnected: s.isConnected !== false,
        queuePosition: !isPureSpectator && queueIdx >= 0 ? queueIdx + 1 : undefined,
      });
    }

    return {
      roomId: this.id,
      mode: this.mode,
      status: this.status,
      createdAt: this.createdAt,
      capacity: this.capacity,
      onlineHumanCount,
      seatedCount: players.length,
      players,
      spectatorCount: spectators.length,
      spectators,
    };
  }

  public checkRoundOverAutoAdvance(): void {
    this.clearRoundOverTimer();
    if (this.status !== 'ROUND_OVER') return;
    const allBots = this.players.every((p) => p !== null && p.isBot);
    if (allBots && this.spectatorQueue.length > 0) {
      this.roundOverTimer = setTimeout(() => {
        const promoted = this.nextRound();
        for (const name of promoted) {
          this.onSpectatorPromoted?.(name);
        }
      }, 8000);
    }
  }

  public clearRoundOverTimer(): void {
    if (this.roundOverTimer) {
      clearTimeout(this.roundOverTimer);
      this.roundOverTimer = null;
    }
  }

  private startTurnTimer(): void {
    this.clearTurnTimer();
    this.turnSecondsLeft = this.tempo === 'fast' ? 30 : 60;
    this.turnInterval = setInterval(() => {
      this.turnSecondsLeft--;
      if (this.turnSecondsLeft <= 0) {
        this.clearTurnTimer();
        this.onTurnTimeout();
      }
      this.notifyStateChange();
    }, 1000);
  }

  private clearTurnTimer(): void {
    if (this.turnInterval) {
      clearInterval(this.turnInterval);
      this.turnInterval = null;
    }
  }

  private onTurnTimeout(): void {
    if (this.status !== 'PLAYING') return;
    const player = this.players[this.currentTurnSeat];
    if (!player || player.hand.length === 0) return;

    const discardTile = player.hand[player.hand.length - 1];
    this.onTurnDiscard(this.currentTurnSeat, discardTile.id);
  }

  private startClaimTimer(): void {
    this.clearClaimTimer();
    this.claimSecondsLeft = this.tempo === 'fast' ? 10 : 20;
    this.claimInterval = setInterval(() => {
      this.claimSecondsLeft--;
      if (this.claimSecondsLeft <= 0) {
        this.clearClaimTimer();
        this.onClaimTimerExpired();
      }
      this.notifyStateChange();
    }, 1000);
  }

  private clearClaimTimer(): void {
    if (this.claimInterval) {
      clearInterval(this.claimInterval);
      this.claimInterval = null;
    }
  }

  private onClaimTimerExpired(): void {
    for (const seat of this.eligibleClaimants.keys()) {
      if (!this.pendingClaims.has(seat)) {
        this.pendingClaims.set(seat, { action: 'pass' });
      }
    }
    this.resolvePendingClaims();
  }

  private processBotClaims(): void {
    for (const [seat, options] of this.eligibleClaimants.entries()) {
      const player = this.players[seat];
      if (player && player.isBot && this.lastDiscard) {
        const action = botChooseClaim(player.hand, this.lastDiscard, options);
        if (this.botDelayMs === 0) {
          this.applyBotClaim(seat, action);
        } else {
          this.botTimer = setTimeout(() => {
            this.applyBotClaim(seat, action);
          }, this.botDelayMs);
        }
      }
    }
  }

  private applyBotClaim(seat: number, action: ReturnType<typeof botChooseClaim>): void {
    if (this.status !== 'CLAIM_PHASE') return;
    if (action === 'hu') {
      this.onClaimAction(seat, 'hu');
    } else if (action === 'kong') {
      this.onClaimAction(seat, 'kong');
    } else if (action === 'pong') {
      this.onClaimAction(seat, 'pong');
    } else if (typeof action === 'object' && action.type === 'chow') {
      this.onClaimAction(seat, 'chow', action.tiles);
    } else {
      this.onClaimAction(seat, 'pass');
    }
  }

  private triggerBotTurn(seat: number): void {
    const execute = () => {
      if (this.status === 'PLAYING' && this.currentTurnSeat === seat) {
        const player = this.players[seat];
        if (player && player.isBot && player.hand.length > 0) {
          const discard = botChooseDiscard(player.hand);
          this.onTurnDiscard(seat, discard.id);
        }
      }
    };

    if (this.botDelayMs === 0) {
      execute();
    } else {
      this.botTimer = setTimeout(execute, this.botDelayMs);
    }
  }

  private notifyStateChange(): void {
    this.onStateChange?.();
  }

  public destroy(): void {
    this.clearTurnTimer();
    this.clearClaimTimer();
    this.clearRoundOverTimer();
    if (this.botTimer) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }
    for (const timer of this.disconnectTimers.values()) {
      clearTimeout(timer);
    }
    this.disconnectTimers.clear();
    this.cheatSockets.clear();
    this.onStateChange = undefined;
    this.onSpectatorPromoted = undefined;
  }
}
