import { useState, useCallback, useRef, useEffect } from 'react';
import {
  Tile,
  Meld,
  GameMode,
  GameStatus,
  ClaimActionType,
  ClaimOptions,
  RoundResult,
  PublicTableState,
  PublicPlayerState,
  Wind,
  WINDS,
  generateDeck,
  shuffleDeck,
  sortTiles,
  dealInitialHands,
  canPong,
  canKongFromDiscard,
  findConcealedKongs,
  findPromotedKongs,
  getValidChows,
  checkAutoHu,
  calculateTai,
  botChooseDiscard,
  botChooseClaim,
  areTilesMatching,
} from '@mahcok/shared';

export interface LocalGameOptions {
  nickname?: string;
  botDelayMs?: number;
}

export interface UseLocalGameReturn {
  gameState: PublicTableState | null;
  winStats: Record<number, number>;
  isPlayerTurn: boolean;
  canAutoHu: boolean;
  concealedKongs: Tile[][];
  promotedKongs: { tile: Tile; meld: Meld }[];
  cheatEnabled: boolean;
  setCheatEnabled: (enabled: boolean) => void;
  startGame: (mode?: GameMode) => void;
  discardTile: (tileId: string) => void;
  claimAction: (action: ClaimActionType, tiles?: Tile[]) => void;
  declareKong: (type: 'concealed' | 'promoted', tileSample?: Tile, tileId?: string) => void;
  triggerAutoHu: () => void;
  nextRound: () => void;
  resetGame: () => void;
}

export class LocalGameEngine {
  public mode: GameMode = '4P';
  public capacity: number = 4;
  public status: GameStatus = 'WAITING_LOBBY';
  public dealerSeat: number = 0;
  public currentTurnSeat: number = 0;
  public tableWind: Wind = 'east';
  public wall: Tile[] = [];
  public hands: Record<number, Tile[]> = {};
  public melds: Record<number, Meld[]> = {};
  public discards: Record<number, Tile[]> = {};
  public lastDiscard: Tile | null = null;
  public lastDiscardSeat: number | null = null;
  public roundResult: RoundResult | null = null;
  public winStats: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
  public eligibleClaimants = new Map<number, ClaimOptions>();
  public botDelayMs: number = 0;
  public nickname: string = 'Kamu';
  public cheatEnabled: boolean = false;
  public onStateChange?: () => void;
  private botTimer: any = null;

  constructor(options: LocalGameOptions = {}) {
    this.nickname = options.nickname?.trim() || 'Kamu';
    this.botDelayMs = options.botDelayMs ?? 400;
  }

  public setCheatEnabled(enabled: boolean): void {
    if (this.cheatEnabled === enabled) return;
    this.cheatEnabled = enabled;
    this.notify();
  }

  public getSeatWind(seat: number): Wind {
    const windIdx = ((seat - this.dealerSeat) % this.capacity + this.capacity) % this.capacity;
    return WINDS[windIdx];
  }

  public resolveSimultaneousHu(winnerSeats: number[], discarderSeat: number): number {
    let bestSeat = winnerSeats[0];
    let minDistance = ((bestSeat - discarderSeat) % this.capacity + this.capacity) % this.capacity;
    if (minDistance === 0) minDistance = this.capacity;

    for (let i = 1; i < winnerSeats.length; i++) {
      const seat = winnerSeats[i];
      let dist = ((seat - discarderSeat) % this.capacity + this.capacity) % this.capacity;
      if (dist === 0) dist = this.capacity;
      if (dist < minDistance) {
        minDistance = dist;
        bestSeat = seat;
      }
    }
    return bestSeat;
  }

  public startGame(mode: GameMode = '4P'): void {
    this.clearBotTimer();
    this.mode = mode;
    this.capacity = mode === '3P' ? 3 : 4;
    this.tableWind = 'east';
    this.lastDiscard = null;
    this.lastDiscardSeat = null;
    this.roundResult = null;
    this.eligibleClaimants.clear();

    const deck = shuffleDeck(generateDeck(this.mode));
    const dealResult = dealInitialHands(deck, this.capacity as 3 | 4, this.dealerSeat);

    this.wall = dealResult.wall;
    for (let s = 0; s < this.capacity; s++) {
      this.hands[s] = [...dealResult.hands[s]];
      this.melds[s] = [];
      this.discards[s] = [];
      if (this.winStats[s] === undefined) {
        this.winStats[s] = 0;
      }
    }

    this.currentTurnSeat = this.dealerSeat;
    this.status = 'PLAYING';

    // Check dealer self-draw Hu
    const dealerHand = this.hands[this.dealerSeat];
    const initial14th = dealerHand[dealerHand.length - 1];
    if (checkAutoHu(dealerHand, this.melds[this.dealerSeat], initial14th, true)) {
      if (this.dealerSeat !== 0) {
        this.endRoundWithWin(this.dealerSeat, undefined, initial14th, true);
        this.notify();
        return;
      }
    }

    if (this.currentTurnSeat !== 0) {
      this.scheduleBotTurn(this.currentTurnSeat);
    }

    this.notify();
  }

  public discardTile(seat: number, tileId: string): void {
    if (this.status !== 'PLAYING' || this.currentTurnSeat !== seat) return;

    const hand = this.hands[seat];
    if (!hand) return;

    const tileIdx = hand.findIndex((t) => t.id === tileId);
    if (tileIdx === -1) return;

    const [discardedTile] = hand.splice(tileIdx, 1);
    this.discards[seat].push(discardedTile);
    this.lastDiscard = discardedTile;
    this.lastDiscardSeat = seat;

    // 1. Claims evaluation for all opponents
    this.eligibleClaimants.clear();
    const isWallEmpty = this.wall.length === 0;

    for (let s = 0; s < this.capacity; s++) {
      if (s === seat) continue;
      const sHand = this.hands[s];
      const hasHu = checkAutoHu(sHand, this.melds[s], discardedTile, false);
      const hasPong = !isWallEmpty && canPong(sHand, discardedTile);
      const hasKong = !isWallEmpty && canKongFromDiscard(sHand, discardedTile);
      const isLeft = s === (seat + 1) % this.capacity;
      const validChows = !isWallEmpty ? getValidChows(sHand, discardedTile, isLeft, this.mode) : [];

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

    const humanOptions = this.eligibleClaimants.get(0);
    const humanCanHu = !!humanOptions?.canHu;

    // If human cannot Hu, bots with winning hands claim Hu immediately
    if (!humanCanHu) {
      const anyBotHu = Array.from(this.eligibleClaimants.entries()).some(
        ([s, opt]) => s !== 0 && opt.canHu
      );
      if (anyBotHu) {
        this.processBotClaims();
        this.notify();
        return;
      }
    }

    // Wall exhausted check when no Hu claim is possible
    if (isWallEmpty && !humanCanHu) {
      this.status = 'ROUND_OVER';
      this.roundResult = { isDraw: true };
      this.notify();
      return;
    }

    // If human (seat 0) can claim, enter CLAIM_PHASE
    if (this.eligibleClaimants.has(0)) {
      this.status = 'CLAIM_PHASE';
      this.notify();
      return;
    }

    // Process bot claims using two-pass priority
    if (this.processBotClaims()) {
      this.notify();
      return;
    }

    // No claims; advance turn
    this.advanceTurnAfterDiscard();
    this.notify();
  }

  private getOtherHuClaimants(excludeSeat: number): number[] {
    const huSeats: number[] = [];
    for (const [s, opts] of this.eligibleClaimants.entries()) {
      if (s !== excludeSeat && opts.canHu) {
        huSeats.push(s);
      }
    }
    return huSeats;
  }

  private resolveAndEndHu(huSeats: number[]): void {
    const winnerSeat =
      huSeats.length === 1
        ? huSeats[0]
        : this.resolveSimultaneousHu(huSeats, this.lastDiscardSeat ?? 0);
    this.endRoundWithWin(winnerSeat, this.lastDiscardSeat ?? undefined, this.lastDiscard ?? undefined, false);
    this.notify();
  }

  public onClaimAction(seat: number, action: ClaimActionType, tiles?: Tile[]): void {
    if (this.status !== 'CLAIM_PHASE') return;
    const options = this.eligibleClaimants.get(seat);
    if (!options) return;

    if (action === 'hu') {
      if (
        !this.lastDiscard ||
        !checkAutoHu(this.hands[seat], this.melds[seat], this.lastDiscard, false)
      ) {
        return;
      }
      const allHuWinners = [seat, ...this.getOtherHuClaimants(seat)];
      this.resolveAndEndHu(allHuWinners);
      return;
    }

    if (action === 'kong') {
      if (!options.canKong) return;
      const otherHu = this.getOtherHuClaimants(seat);
      if (otherHu.length > 0) {
        this.resolveAndEndHu(otherHu);
        return;
      }
      this.executeKong(seat);
      this.notify();
      return;
    }

    if (action === 'pong') {
      if (!options.canPong) return;
      const otherHu = this.getOtherHuClaimants(seat);
      if (otherHu.length > 0) {
        this.resolveAndEndHu(otherHu);
        return;
      }
      this.executePong(seat);
      this.notify();
      return;
    }

    if (action === 'chow') {
      if (!options.canChow) return;
      const otherHu = this.getOtherHuClaimants(seat);
      if (otherHu.length > 0) {
        this.resolveAndEndHu(otherHu);
        return;
      }
      const success = this.executeChow(seat, tiles);
      if (success) {
        this.notify();
      }
      return;
    }

    if (action === 'pass') {
      this.eligibleClaimants.delete(seat);
      if (this.processBotClaims()) {
        this.notify();
        return;
      }

      this.advanceTurnAfterDiscard();
      this.notify();
    }
  }

  public declareConcealedKong(seat: number, tileSample: Tile): boolean {
    if (this.status !== 'PLAYING' || this.currentTurnSeat !== seat) return false;
    const hand = this.hands[seat];
    if (!hand) return false;

    const matching = hand.filter((t) => areTilesMatching(t, tileSample));
    if (matching.length < 4) return false;

    this.hands[seat] = hand.filter((t) => !areTilesMatching(t, tileSample));
    this.melds[seat].push({
      type: 'kong',
      tiles: matching.slice(0, 4),
      isConcealed: true,
    });

    if (this.wall.length === 0) {
      this.status = 'ROUND_OVER';
      this.roundResult = { isDraw: true };
      this.notify();
      return true;
    }

    const replacement = this.wall.pop()!;
    this.hands[seat].push(replacement);

    if (checkAutoHu(this.hands[seat], this.melds[seat], replacement, true)) {
      this.endRoundWithWin(seat, undefined, replacement, true);
    }

    this.notify();
    return true;
  }

  public declarePromotedKong(seat: number, tileId: string): boolean {
    if (this.status !== 'PLAYING' || this.currentTurnSeat !== seat) return false;
    const hand = this.hands[seat];
    if (!hand) return false;

    const tileIdx = hand.findIndex((t) => t.id === tileId);
    if (tileIdx === -1) return false;
    const tile = hand[tileIdx];

    const targetMeld = this.melds[seat].find(
      (m) =>
        m.type === 'pong' &&
        !m.isConcealed &&
        m.tiles.length >= 3 &&
        areTilesMatching(m.tiles[0], tile)
    );
    if (!targetMeld) return false;

    hand.splice(tileIdx, 1);
    targetMeld.type = 'kong';
    targetMeld.tiles.push(tile);

    if (this.wall.length === 0) {
      this.status = 'ROUND_OVER';
      this.roundResult = { isDraw: true };
      this.notify();
      return true;
    }

    const replacement = this.wall.pop()!;
    this.hands[seat].push(replacement);

    if (checkAutoHu(this.hands[seat], this.melds[seat], replacement, true)) {
      this.endRoundWithWin(seat, undefined, replacement, true);
    }

    this.notify();
    return true;
  }

  public triggerAutoHu(seat: number = 0): void {
    if (this.status === 'PLAYING' && this.currentTurnSeat === seat) {
      const hand = this.hands[seat];
      const winningTile = hand[hand.length - 1];
      if (checkAutoHu(hand, this.melds[seat], winningTile, true)) {
        this.endRoundWithWin(seat, undefined, winningTile, true);
        this.notify();
      }
    } else if (this.status === 'CLAIM_PHASE' && this.lastDiscard) {
      const hand = this.hands[seat];
      if (checkAutoHu(hand, this.melds[seat], this.lastDiscard, false)) {
        this.endRoundWithWin(seat, this.lastDiscardSeat ?? undefined, this.lastDiscard, false);
        this.notify();
      }
    }
  }

  public nextRound(): void {
    if (this.status !== 'ROUND_OVER') return;

    const isDealerWin =
      !this.roundResult?.isDraw && this.roundResult?.winnerSeat === this.dealerSeat;
    if (!isDealerWin) {
      this.dealerSeat = (this.dealerSeat + 1) % this.capacity;
    }

    this.startGame(this.mode);
  }

  public resetGame(): void {
    this.clearBotTimer();
    this.status = 'WAITING_LOBBY';
    this.dealerSeat = 0;
    this.currentTurnSeat = 0;
    this.lastDiscard = null;
    this.lastDiscardSeat = null;
    this.roundResult = null;
    this.wall = [];
    this.hands = {};
    this.melds = {};
    this.discards = {};
    this.winStats = { 0: 0, 1: 0, 2: 0, 3: 0 };
    this.eligibleClaimants.clear();
    this.notify();
  }

  public getSanitizedState(): PublicTableState | null {
    if (this.status === 'WAITING_LOBBY') {
      return null;
    }

    const opponents: PublicPlayerState[] = [];

    for (let s = 1; s < this.capacity; s++) {
      opponents.push({
        seat: s,
        nickname: this.getPlayerNickname(s),
        isBot: true,
        tileCount: this.hands[s]?.length ?? 0,
        melds: this.melds[s] ? [...this.melds[s]] : [],
        discards: this.discards[s] ? [...this.discards[s]] : [],
        winCount: this.winStats[s] ?? 0,
        isConnected: true,
      });
    }

    const humanClaimOptions =
      this.status === 'CLAIM_PHASE' ? this.eligibleClaimants.get(0) || null : null;

    let openHands: Record<number, Tile[]> | undefined = undefined;
    if (this.cheatEnabled) {
      openHands = {};
      for (let s = 0; s < this.capacity; s++) {
        if (this.hands[s]) {
          openHands[s] = [...this.hands[s]];
        }
      }
    }

    return {
      roomId: 'LOCAL_SINGLEPLAYER',
      mode: this.mode,
      status: this.status,
      dealerSeat: this.dealerSeat,
      currentTurnSeat: this.currentTurnSeat,
      tableWind: this.tableWind,
      wallCount: this.wall.length,
      lastDiscard: this.lastDiscard,
      lastDiscardSeat: this.lastDiscardSeat,
      mySeat: 0,
      myHand: this.hands[0] ? [...this.hands[0]] : [],
      myMelds: this.melds[0] ? [...this.melds[0]] : [],
      myDiscards: this.discards[0] ? [...this.discards[0]] : [],
      opponents,
      claimOptions: humanClaimOptions,
      roundResult: this.roundResult,
      openHands,
    };
  }

  private advanceTurnAfterDiscard(): void {
    this.eligibleClaimants.clear();

    if (this.wall.length === 0) {
      this.status = 'ROUND_OVER';
      this.roundResult = { isDraw: true };
      return;
    }

    const nextSeat = ((this.lastDiscardSeat ?? this.currentTurnSeat) + 1) % this.capacity;
    this.currentTurnSeat = nextSeat;
    this.status = 'PLAYING';

    const drawnTile = this.wall.shift()!;
    this.hands[nextSeat].push(drawnTile);

    // Check Tsumo for next player
    if (checkAutoHu(this.hands[nextSeat], this.melds[nextSeat], drawnTile, true)) {
      if (nextSeat !== 0) {
        this.endRoundWithWin(nextSeat, undefined, drawnTile, true);
        return;
      }
    }

    if (nextSeat !== 0) {
      this.scheduleBotTurn(nextSeat);
    }
  }

  private executePong(seat: number): void {
    const hand = this.hands[seat];
    const discard = this.lastDiscard;
    if (!hand || !discard) return;

    if (this.lastDiscardSeat !== null && this.discards[this.lastDiscardSeat]) {
      const d = this.discards[this.lastDiscardSeat];
      const idx = d.findIndex((t) => t.id === discard.id);
      if (idx !== -1) d.splice(idx, 1);
    }

    const matches: number[] = [];
    for (let i = 0; i < hand.length && matches.length < 2; i++) {
      if (areTilesMatching(hand[i], discard)) {
        matches.push(i);
      }
    }
    if (matches.length < 2) return;

    matches.sort((a, b) => b - a);
    const melded: Tile[] = [];
    for (const idx of matches) {
      melded.push(hand.splice(idx, 1)[0]);
    }

    this.melds[seat].push({
      type: 'pong',
      tiles: [melded[0], melded[1], discard],
      sourceSeat: this.lastDiscardSeat ?? undefined,
      isConcealed: false,
    });

    this.lastDiscard = null;
    this.lastDiscardSeat = null;
    this.status = 'PLAYING';
    this.currentTurnSeat = seat;
    this.eligibleClaimants.clear();

    if (seat !== 0) {
      this.scheduleBotTurn(seat);
    }
  }

  private executeKong(seat: number): void {
    const hand = this.hands[seat];
    const discard = this.lastDiscard;
    if (!hand || !discard) return;

    if (this.lastDiscardSeat !== null && this.discards[this.lastDiscardSeat]) {
      const d = this.discards[this.lastDiscardSeat];
      const idx = d.findIndex((t) => t.id === discard.id);
      if (idx !== -1) d.splice(idx, 1);
    }

    const matches: number[] = [];
    for (let i = 0; i < hand.length && matches.length < 3; i++) {
      if (areTilesMatching(hand[i], discard)) {
        matches.push(i);
      }
    }
    if (matches.length < 3) return;

    matches.sort((a, b) => b - a);
    const melded: Tile[] = [];
    for (const idx of matches) {
      melded.push(hand.splice(idx, 1)[0]);
    }

    this.melds[seat].push({
      type: 'kong',
      tiles: [...melded, discard],
      sourceSeat: this.lastDiscardSeat ?? undefined,
      isConcealed: false,
    });

    this.lastDiscard = null;
    this.lastDiscardSeat = null;
    this.eligibleClaimants.clear();

    if (this.wall.length === 0) {
      this.status = 'ROUND_OVER';
      this.roundResult = { isDraw: true };
      return;
    }

    const replacement = this.wall.pop()!;
    this.hands[seat].push(replacement);

    if (checkAutoHu(this.hands[seat], this.melds[seat], replacement, true)) {
      this.endRoundWithWin(seat, undefined, replacement, true);
      return;
    }

    this.status = 'PLAYING';
    this.currentTurnSeat = seat;

    if (seat !== 0) {
      this.scheduleBotTurn(seat);
    }
  }

  private processBotClaims(): boolean {
    if (this.eligibleClaimants.size === 0 || !this.lastDiscard) return false;

    // Collect bot choices for all eligible bots (skip human at seat 0)
    const botChoices = new Map<number, ReturnType<typeof botChooseClaim>>();
    for (const [botSeat, botOptions] of this.eligibleClaimants.entries()) {
      if (botSeat === 0) continue;
      const choice = botChooseClaim(this.hands[botSeat], this.lastDiscard, botOptions);
      botChoices.set(botSeat, choice);
    }

    // Pass 1: check and execute Hu (if any) across all eligible bots
    const botHuSeats: number[] = [];
    for (const [botSeat, choice] of botChoices.entries()) {
      if (choice === 'hu') {
        if (checkAutoHu(this.hands[botSeat], this.melds[botSeat], this.lastDiscard, false)) {
          botHuSeats.push(botSeat);
        }
      }
    }
    if (botHuSeats.length > 0) {
      const winnerSeat =
        botHuSeats.length === 1
          ? botHuSeats[0]
          : this.resolveSimultaneousHu(botHuSeats, this.lastDiscardSeat ?? 0);
      this.endRoundWithWin(winnerSeat, this.lastDiscardSeat ?? undefined, this.lastDiscard ?? undefined, false);
      return true;
    }

    // Pass 1b: Kong or Pong claims across all eligible bots
    for (const [botSeat, choice] of botChoices.entries()) {
      if (choice === 'kong') {
        this.executeKong(botSeat);
        return true;
      } else if (choice === 'pong') {
        this.executePong(botSeat);
        return true;
      }
    }

    // Pass 2: check and execute Chow claims only if no bot claimed Kong or Pong
    for (const [botSeat, choice] of botChoices.entries()) {
      if (typeof choice === 'object' && choice.type === 'chow') {
        if (this.executeChow(botSeat, choice.tiles)) {
          return true;
        }
      }
    }

    return false;
  }

  private executeChow(seat: number, chosenTiles?: Tile[]): boolean {
    const hand = this.hands[seat];
    const discard = this.lastDiscard;
    const options = this.eligibleClaimants.get(seat);
    const validChows = options?.validChows ?? [];
    if (!hand || !discard || !options?.canChow || validChows.length === 0) return false;

    let tilesToUse: Tile[] = [];
    if (chosenTiles && chosenTiles.length === 2) {
      const isValidPair = validChows.some((pair) => {
        return (
          pair.length === 2 &&
          ((pair[0].id === chosenTiles[0].id && pair[1].id === chosenTiles[1].id) ||
            (pair[0].id === chosenTiles[1].id && pair[1].id === chosenTiles[0].id))
        );
      });
      if (!isValidPair) return false;
      tilesToUse = chosenTiles;
    } else {
      tilesToUse = validChows[0];
    }

    if (tilesToUse.length !== 2) return false;

    const idx1 = hand.findIndex((h) => h.id === tilesToUse[0].id);
    const idx2 = hand.findIndex(
      (h) => h.id === tilesToUse[1].id && h.id !== tilesToUse[0].id
    );
    if (idx1 === -1 || idx2 === -1) return false;

    if (this.lastDiscardSeat !== null && this.discards[this.lastDiscardSeat]) {
      const d = this.discards[this.lastDiscardSeat];
      const idx = d.findIndex((t) => t.id === discard.id);
      if (idx !== -1) d.splice(idx, 1);
    }

    const removeIndices = [idx1, idx2].sort((a, b) => b - a);
    for (const idx of removeIndices) {
      hand.splice(idx, 1);
    }

    const meldTiles = [...tilesToUse, discard].sort((a, b) => {
      const valA = typeof a.value === 'number' ? a.value : 0;
      const valB = typeof b.value === 'number' ? b.value : 0;
      return valA - valB;
    });

    this.melds[seat].push({
      type: 'chow',
      tiles: meldTiles,
      sourceSeat: this.lastDiscardSeat ?? undefined,
      isConcealed: false,
    });

    this.lastDiscard = null;
    this.lastDiscardSeat = null;
    this.status = 'PLAYING';
    this.currentTurnSeat = seat;
    this.eligibleClaimants.clear();

    if (seat !== 0) {
      this.scheduleBotTurn(seat);
    }
    return true;
  }

  private scheduleBotTurn(seat: number): void {
    this.clearBotTimer();
    const runTurn = () => {
      if (this.status !== 'PLAYING' || this.currentTurnSeat !== seat) return;
      const hand = this.hands[seat];
      if (!hand || hand.length === 0) return;

      const chosenTile = botChooseDiscard(hand);
      this.discardTile(seat, chosenTile.id);
    };

    if (this.botDelayMs === 0) {
      runTurn();
    } else {
      this.botTimer = setTimeout(runTurn, this.botDelayMs);
    }
  }

  private getPlayerNickname(seat: number): string {
    if (seat === 0) {
      return this.nickname;
    }
    const botNames = ['Bot Alpha', 'Bot Beta', 'Bot Gamma'];
    return botNames[seat - 1] || `Bot ${seat}`;
  }

  private endRoundWithWin(
    winnerSeat: number,
    discarderSeat?: number,
    winningTile?: Tile,
    isTsumo: boolean = false
  ): void {
    this.clearBotTimer();
    this.status = 'ROUND_OVER';
    this.winStats[winnerSeat] = (this.winStats[winnerSeat] || 0) + 1;

    const winnerHand = this.hands[winnerSeat] || [];
    const winnerMelds = this.melds[winnerSeat] || [];
    const actualWinningTile =
      winningTile || (winnerHand.length > 0 ? winnerHand[winnerHand.length - 1] : undefined);

    const concealedTiles = [...winnerHand];
    if (actualWinningTile && !concealedTiles.some((t) => t.id === actualWinningTile.id)) {
      concealedTiles.push(actualWinningTile);
    }
    const sortedConcealed = sortTiles(concealedTiles);
    const copiedMelds: Meld[] = winnerMelds.map((m) => ({
      ...m,
      tiles: [...m.tiles],
    }));

    let taiBreakdown = undefined;
    if (actualWinningTile) {
      taiBreakdown = calculateTai({
        hand: winnerHand,
        melds: winnerMelds,
        winningTile: actualWinningTile,
        isTsumo,
        seatWind: this.getSeatWind(winnerSeat),
        tableWind: this.tableWind,
      });
    }

    this.roundResult = {
      isDraw: false,
      winnerSeat,
      winnerNickname: this.getPlayerNickname(winnerSeat),
      discarderSeat,
      winningTile: actualWinningTile,
      winningHand: sortedConcealed,
      winningMelds: copiedMelds,
      isTsumo,
      taiBreakdown,
    };
  }

  public clearBotTimer(): void {
    if (this.botTimer) {
      clearTimeout(this.botTimer);
      this.botTimer = null;
    }
  }

  private notify(): void {
    this.onStateChange?.();
  }
}

export function useLocalGame(options: LocalGameOptions = {}): UseLocalGameReturn {
  const engineRef = useRef<LocalGameEngine | null>(null);
  const [, setTick] = useState(0);

  if (!engineRef.current) {
    engineRef.current = new LocalGameEngine(options);
  }

  // Keep options updated
  useEffect(() => {
    if (engineRef.current) {
      if (options.nickname) engineRef.current.nickname = options.nickname;
      if (options.botDelayMs !== undefined) engineRef.current.botDelayMs = options.botDelayMs;
    }
  }, [options.nickname, options.botDelayMs]);

  useEffect(() => {
    const engine = engineRef.current;
    if (engine) {
      engine.onStateChange = () => {
        setTick((t) => t + 1);
      };
    }
    return () => {
      engine?.clearBotTimer();
    };
  }, []);

  const engine = engineRef.current!;
  const gameState = engine.getSanitizedState();

  const isPlayerTurn = gameState?.currentTurnSeat === 0 && gameState?.status === 'PLAYING';

  const myHand = gameState?.myHand || [];
  const myMelds = engine.melds[0] || [];

  // Check if player has auto-hu option
  const canAutoHu = Boolean(
    (isPlayerTurn &&
      myHand.length > 0 &&
      checkAutoHu(myHand, myMelds, myHand[myHand.length - 1], true)) ||
      (gameState?.status === 'CLAIM_PHASE' &&
        gameState.lastDiscard &&
        checkAutoHu(myHand, myMelds, gameState.lastDiscard, false))
  );

  const concealedKongs = isPlayerTurn ? findConcealedKongs(myHand) : [];
  const promotedKongs = isPlayerTurn ? findPromotedKongs(myHand, myMelds) : [];

  const startGame = useCallback((mode: GameMode = '4P') => {
    engineRef.current?.startGame(mode);
  }, []);

  const discardTile = useCallback((tileId: string) => {
    engineRef.current?.discardTile(0, tileId);
  }, []);

  const claimAction = useCallback((action: ClaimActionType, tiles?: Tile[]) => {
    engineRef.current?.onClaimAction(0, action, tiles);
  }, []);

  const declareKong = useCallback(
    (type: 'concealed' | 'promoted', tileSample?: Tile, tileId?: string) => {
      if (type === 'concealed' && tileSample) {
        engineRef.current?.declareConcealedKong(0, tileSample);
      } else if (type === 'promoted' && tileId) {
        engineRef.current?.declarePromotedKong(0, tileId);
      }
    },
    []
  );

  const triggerAutoHu = useCallback(() => {
    engineRef.current?.triggerAutoHu(0);
  }, []);

  const nextRound = useCallback(() => {
    engineRef.current?.nextRound();
  }, []);

  const resetGame = useCallback(() => {
    engineRef.current?.resetGame();
  }, []);

  const setCheatEnabled = useCallback((enabled: boolean) => {
    engineRef.current?.setCheatEnabled(enabled);
  }, []);

  return {
    gameState,
    winStats: engine.winStats,
    isPlayerTurn,
    canAutoHu,
    concealedKongs,
    promotedKongs,
    cheatEnabled: engine.cheatEnabled,
    setCheatEnabled,
    startGame,
    discardTile,
    claimAction,
    declareKong,
    triggerAutoHu,
    nextRound,
    resetGame,
  };
}
