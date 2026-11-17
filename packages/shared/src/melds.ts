import {
  Tile,
  GameMode,
  Meld,
  NUMERIC_SUITS,
} from './types.js';

/**
 * Checks whether two tiles match in suit and value.
 */
export function areTilesMatching(a: Tile, b: Tile): boolean {
  return a.suit === b.suit && a.value === b.value;
}

/**
 * Determines if a player can claim Pong on a discard.
 * Requires at least 2 matching tiles in hand (same suit and value).
 * Pong can be claimed from any opponent.
 */
export function canPong(hand: Tile[], discard: Tile): boolean {
  const matches = hand.filter((t) => areTilesMatching(t, discard));
  return matches.length >= 2;
}

/**
 * Determines if a player can claim a Melded Kong directly from an opponent's discard.
 * Requires at least 3 matching tiles in hand (same suit and value).
 */
export function canKongFromDiscard(hand: Tile[], discard: Tile): boolean {
  const matches = hand.filter((t) => areTilesMatching(t, discard));
  return matches.length >= 3;
}

/**
 * Identifies any concealed Kongs currently held in the hand.
 * A concealed Kong consists of 4 matching tiles (same suit and value).
 * Returns an array of 4-tile sets.
 */
export function findConcealedKongs(hand: Tile[]): Tile[][] {
  const groups = new Map<string, Tile[]>();
  for (const tile of hand) {
    const key = `${tile.suit}:${tile.value}`;
    const group = groups.get(key) || [];
    group.push(tile);
    groups.set(key, group);
  }

  const kongs: Tile[][] = [];
  for (const group of groups.values()) {
    if (group.length >= 4) {
      kongs.push(group.slice(0, 4));
    }
  }

  return kongs;
}

/**
 * Promoted Kong (加槓): A player who already has an exposed Pong meld
 * draws or holds the 4th matching tile in hand.
 * Returns an array of pairings { tile, meld } indicating the tile in hand and the Pong meld.
 */
export function findPromotedKongs(
  hand: Tile[],
  exposedMelds: Meld[]
): { tile: Tile; meld: Meld }[] {
  const result: { tile: Tile; meld: Meld }[] = [];

  for (const meld of exposedMelds) {
    if (meld.type !== 'pong' || meld.isConcealed || !meld.tiles || meld.tiles.length === 0) {
      continue;
    }
    const sample = meld.tiles[0];
    const matchingTile = hand.find((t) => areTilesMatching(t, sample));
    if (matchingTile) {
      result.push({ tile: matchingTile, meld });
    }
  }

  return result;
}

/**
 * Returns all valid pairs of tiles in `hand` that can combine with `discard` to form a Chow sequence.
 *
 * Critical Indonesian Mahjong rules for Chow:
 * 1. Mode must strictly be '4P' (Chow is completely disabled in '3P' mode).
 * 2. Can ONLY be claimed from the player immediately to the left (`isLeftPlayer === true`).
 * 3. Discard must be a numeric suit ('tong', 'tiao', 'wan') with a numeric value (1-9).
 *
 * Returns an array of 2-tile tuples/arrays [tileA, tileB] sorted ascending by value.
 */
export function getValidChows(
  hand: Tile[],
  discard: Tile,
  isLeftPlayer: boolean,
  mode: GameMode
): Tile[][] {
  if (mode !== '4P' || !isLeftPlayer) {
    return [];
  }

  if (
    !NUMERIC_SUITS.includes(discard.suit) ||
    typeof discard.value !== 'number'
  ) {
    return [];
  }

  const suit = discard.suit;
  const v = discard.value;

  // Potential 2-tile patterns from hand that combine with v to form a Chow:
  // 1. [v - 2, v - 1] + v -> forms [v - 2, v - 1, v]
  // 2. [v - 1, v + 1] + v -> forms [v - 1, v, v + 1]
  // 3. [v + 1, v + 2] + v -> forms [v, v + 1, v + 2]
  const candidatePatterns: [number, number][] = [
    [v - 2, v - 1],
    [v - 1, v + 1],
    [v + 1, v + 2],
  ];

  const validChows: Tile[][] = [];

  for (const [v1, v2] of candidatePatterns) {
    if (v1 < 1 || v2 > 9) {
      continue;
    }

    const t1 = hand.find((t) => t.suit === suit && t.value === v1);
    const t2 = hand.find((t) => t.suit === suit && t.value === v2);

    if (t1 && t2) {
      validChows.push([t1, t2]);
    }
  }

  return validChows;
}
