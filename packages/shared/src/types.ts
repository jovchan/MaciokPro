/**
 * Core domain types and tile helper functions for Indonesian Mahjong ("MaciokPro").
 */

export type Suit = 'tong' | 'tiao' | 'wan' | 'wind' | 'dragon';

export type Wind = 'east' | 'south' | 'west' | 'north';

export type Dragon = 'red' | 'green' | 'white';

export type TileValue = number | Wind | Dragon;

export type TileId = string;

export interface Tile {
  id: TileId;
  suit: Suit;
  value: TileValue;
  index: number;
}

export type MeldType = 'pong' | 'kong' | 'chow';

export interface Meld {
  type: MeldType;
  tiles: Tile[];
  sourceSeat?: PlayerSeat;
  isConcealed?: boolean;
}

export type PlayerSeat = number;

export type GameMode = '3P' | '4P';

export type RoomTempo = 'casual' | 'fast';

export type ClaimActionType = 'pong' | 'kong' | 'chow' | 'pass' | 'hu';

export type GameStatus = 'WAITING_LOBBY' | 'PLAYING' | 'CLAIM_PHASE' | 'ROUND_OVER';

export interface ClaimOptions {
  canPong: boolean;
  canKong: boolean;
  canChow: boolean;
  canHu?: boolean;
  validChows?: Tile[][];
}

export interface PlayerState {
  id: string;
  seat: PlayerSeat;
  nickname: string;
  isBot: boolean;
  hand: Tile[];
  melds: Meld[];
  discards: Tile[];
  winCount: number;
  score?: number;
  isReady?: boolean;
  isConnected?: boolean;
}

export interface PublicPlayerState {
  seat: PlayerSeat;
  nickname: string;
  isBot: boolean;
  tileCount: number;
  melds: Meld[];
  discards: Tile[];
  winCount: number;
  isConnected?: boolean;
}

export interface SpectatorInfo {
  id: string;
  nickname: string;
  joinedAt: number;
  pureSpectator?: boolean;
  clientId?: string;
  isConnected?: boolean;
}

export type RoomNoticeType =
  | 'player_joined'
  | 'player_left'
  | 'spectator_joined'
  | 'spectator_promoted'
  | 'player_disconnected'
  | 'player_reconnected';

export interface RoomNotice {
  id: string;
  type: RoomNoticeType;
  nickname: string;
  timestamp: number;
}

export interface TurnNudgePayload {
  id: string;
  fromNickname: string;
  targetSeat: PlayerSeat;
  targetNickname: string;
  timestamp: number;
}

export interface TaiItem {
  name: string;
  tai: number;
}

export interface TaiBreakdown {
  totalTai: number;
  items: TaiItem[];
}

export interface RoundResult {
  isDraw: boolean;
  winnerSeat?: PlayerSeat;
  winnerNickname?: string;
  discarderSeat?: PlayerSeat;
  winningTile?: Tile;
  winningHand?: Tile[];
  winningMelds?: Meld[];
  isTsumo?: boolean;
  taiBreakdown?: TaiBreakdown;
  scores?: Record<PlayerSeat, number>;
}

export interface PublicTableState {
  roomId: string;
  mode: GameMode;
  status: GameStatus;
  dealerSeat: PlayerSeat;
  hostSeat?: number;
  currentTurnSeat: PlayerSeat;
  tableWind: Wind;
  wallCount: number;
  lastDiscard: Tile | null;
  lastDiscardSeat: PlayerSeat | null;
  mySeat?: PlayerSeat;
  myHand?: Tile[];
  myMelds?: Meld[];
  myDiscards?: Tile[];
  opponents: PublicPlayerState[];
  claimSecondsLeft?: number;
  turnSecondsLeft?: number;
  roomTempo?: RoomTempo;
  maxTurnSeconds?: number;
  maxClaimSeconds?: number;
  claimOptions?: ClaimOptions | null;
  roundResult?: RoundResult | null;
  isSpectator?: boolean;
  isPureSpectator?: boolean;
  spectatorQueuePosition?: number;
  openHands?: Record<number, Tile[]>;
}

export interface AdminPlayerSummary {
  seat: PlayerSeat;
  nickname: string;
  isBot: boolean;
  isConnected: boolean;
  isHost: boolean;
}

export interface AdminSpectatorSummary {
  nickname: string;
  isPureSpectator: boolean;
  isConnected: boolean;
  queuePosition?: number;
}

export interface AdminRoomSummary {
  roomId: string;
  mode: GameMode;
  status: GameStatus;
  createdAt: number;
  capacity: number;
  onlineHumanCount: number;
  seatedCount: number;
  players: AdminPlayerSummary[];
  spectatorCount: number;
  spectators: AdminSpectatorSummary[];
}

export interface ScoringParams {
  hand: Tile[];
  melds: Meld[];
  winningTile: Tile;
  isTsumo: boolean;
  seatWind: Wind;
  tableWind: Wind;
}

export const SUITS: readonly Suit[] = ['tong', 'tiao', 'wan', 'wind', 'dragon'] as const;
export const NUMERIC_SUITS: readonly Suit[] = ['tong', 'tiao', 'wan'] as const;
export const WINDS: readonly Wind[] = ['east', 'south', 'west', 'north'] as const;
export const DRAGONS: readonly Dragon[] = ['red', 'green', 'white'] as const;

/**
 * Creates a Tile object with a standardized ID.
 */
export function createTile(suit: Suit, value: TileValue, index: number = 0): Tile {
  const normalizedValue = typeof value === 'string' && /^[1-9]$/.test(value) ? parseInt(value, 10) : value;
  const id: TileId = `${suit}-${normalizedValue}-${index}`;
  return {
    id,
    suit,
    value: normalizedValue,
    index,
  };
}

/**
 * Checks if a tile ID follows the legal structure and valid ranges.
 */
export function isValidTileId(id: string): boolean {
  if (typeof id !== 'string') return false;
  const parts = id.split('-');
  if (parts.length !== 3) return false;

  const [suitStr, valStr, indexStr] = parts;
  if (!/^\d+$/.test(indexStr)) return false;
  const index = parseInt(indexStr, 10);
  if (index < 0 || index > 3) return false;

  if (suitStr === 'tong' || suitStr === 'tiao' || suitStr === 'wan') {
    if (!/^[1-9]$/.test(valStr)) return false;
    return true;
  }

  if (suitStr === 'wind') {
    return (WINDS as readonly string[]).includes(valStr);
  }

  if (suitStr === 'dragon') {
    return (DRAGONS as readonly string[]).includes(valStr);
  }

  return false;
}

/**
 * Parses a valid tile ID back into a Tile object.
 * Throws an error if the tile ID is invalid.
 */
export function parseTileId(id: string): Tile {
  if (!isValidTileId(id)) {
    throw new Error(`Invalid tile ID: ${id}`);
  }

  const parts = id.split('-');
  const suit = parts[0] as Suit;
  const valStr = parts[1];
  const index = parseInt(parts[2], 10);

  let value: TileValue;
  if (suit === 'tong' || suit === 'tiao' || suit === 'wan') {
    value = parseInt(valStr, 10);
  } else {
    value = valStr as Wind | Dragon;
  }

  return createTile(suit, value, index);
}
