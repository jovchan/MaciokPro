import {
  Tile,
  GameMode,
  createTile,
  WINDS,
  DRAGONS,
  Suit,
  Wind,
  Dragon,
} from './types.js';

const SUIT_ORDER: Record<Suit, number> = {
  tong: 0,
  tiao: 1,
  wan: 2,
  wind: 3,
  dragon: 4,
};

const WIND_ORDER: Record<Wind, number> = {
  east: 0,
  south: 1,
  west: 2,
  north: 3,
};

const DRAGON_ORDER: Record<Dragon, number> = {
  red: 0,
  green: 1,
  white: 2,
};

/**
 * Sorts an array of Mahjong tiles into standard order:
 * 1. Suit order: tong -> tiao -> wan -> wind -> dragon
 * 2. Value order:
 *    - Numbered suits: 1 through 9
 *    - Winds: east -> south -> west -> north
 *    - Dragons: red -> green -> white
 * 3. Secondary order: tile index (0..3) for identical tiles
 * Preserves all tile objects and returns a new sorted array.
 */
export function sortTiles(tiles: Tile[]): Tile[] {
  return [...tiles].sort((a, b) => {
    if (a.suit !== b.suit) {
      return (SUIT_ORDER[a.suit] ?? 99) - (SUIT_ORDER[b.suit] ?? 99);
    }

    if (a.suit === 'wind') {
      const diff = (WIND_ORDER[a.value as Wind] ?? 99) - (WIND_ORDER[b.value as Wind] ?? 99);
      if (diff !== 0) return diff;
    } else if (a.suit === 'dragon') {
      const diff = (DRAGON_ORDER[a.value as Dragon] ?? 99) - (DRAGON_ORDER[b.value as Dragon] ?? 99);
      if (diff !== 0) return diff;
    } else {
      const valA = typeof a.value === 'number' ? a.value : parseInt(String(a.value), 10);
      const valB = typeof b.value === 'number' ? b.value : parseInt(String(b.value), 10);
      const diff = valA - valB;
      if (diff !== 0) return diff;
    }

    return (a.index ?? 0) - (b.index ?? 0);
  });
}

/**
 * Creates a deterministic pseudo-random number generator if seed is provided,
 * otherwise falls back to Math.random.
 */
function createRng(seed?: number): () => number {
  if (seed === undefined) {
    return Math.random;
  }
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates the full tile deck based on the game mode.
 * - 4P mode: 136 tiles (Tong 1-9, Tiao 1-9, Wan 1-9, 4 Winds, 3 Dragons - 4 copies each).
 * - 3P mode: 100 tiles (Wan suit completely stripped out; only Tong, Tiao, Winds, Dragons).
 */
export function generateDeck(mode: GameMode): Tile[] {
  const deck: Tile[] = [];
  const numericSuits = mode === '3P' ? (['tong', 'tiao'] as const) : (['tong', 'tiao', 'wan'] as const);

  // Numeric suits (1 through 9)
  for (const suit of numericSuits) {
    for (let value = 1; value <= 9; value++) {
      for (let copy = 0; copy < 4; copy++) {
        deck.push(createTile(suit, value, copy));
      }
    }
  }

  // Winds (East, South, West, North)
  for (const wind of WINDS) {
    for (let copy = 0; copy < 4; copy++) {
      deck.push(createTile('wind', wind, copy));
    }
  }

  // Dragons (Red, Green, White)
  for (const dragon of DRAGONS) {
    for (let copy = 0; copy < 4; copy++) {
      deck.push(createTile('dragon', dragon, copy));
    }
  }

  return deck;
}

/**
 * Shuffles a deck of tiles using the Fisher-Yates algorithm.
 * Returns a new array, leaving the input deck unmodified.
 * Supports an optional seed for deterministic shuffling.
 */
export function shuffleDeck(deck: Tile[], seed?: number): Tile[] {
  const result = [...deck];
  const rng = createRng(seed);

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }

  return result;
}

/**
 * Simulates rolling two standard 6-sided dice.
 * Returns a tuple [die1, die2] with values between 1 and 6.
 */
export function rollDice(): [number, number] {
  const d1 = Math.floor(Math.random() * 6) + 1;
  const d2 = Math.floor(Math.random() * 6) + 1;
  return [d1, d2];
}

export interface InitialDealResult {
  hands: Record<number, Tile[]>;
  wall: Tile[];
  dealerSeat: number;
}

/**
 * Deals initial hands following traditional Mahjong batch deal pattern (4-4-4-1).
 * Dealer receives 14 tiles (13 + 1 extra initial draw), other players receive 13 tiles.
 * Remaining tiles form the wall.
 */
export function dealInitialHands(
  deck: Tile[],
  playerCount: 3 | 4,
  dealerSeat: number
): InitialDealResult {
  const minTiles = playerCount * 13 + 1;
  if (deck.length < minTiles) {
    throw new Error(`Insufficient tiles to deal initial hands: expected at least ${minTiles}, got ${deck.length}`);
  }

  const normalizedDealer = ((dealerSeat % playerCount) + playerCount) % playerCount;
  const hands: Record<number, Tile[]> = {};

  for (let seat = 0; seat < playerCount; seat++) {
    hands[seat] = [];
  }

  let cursor = 0;

  // 3 rounds of 4 tiles per player (total 12 each)
  for (let round = 0; round < 3; round++) {
    for (let step = 0; step < playerCount; step++) {
      const seat = (normalizedDealer + step) % playerCount;
      hands[seat].push(...deck.slice(cursor, cursor + 4));
      cursor += 4;
    }
  }

  // 1 round of 1 tile per player (total 13 each)
  for (let step = 0; step < playerCount; step++) {
    const seat = (normalizedDealer + step) % playerCount;
    hands[seat].push(deck[cursor]);
    cursor += 1;
  }

  // Final initial draw for dealer (total 14 tiles)
  hands[normalizedDealer].push(deck[cursor]);
  cursor += 1;

  const wall = deck.slice(cursor);

  return {
    hands,
    wall,
    dealerSeat: normalizedDealer,
  };
}
