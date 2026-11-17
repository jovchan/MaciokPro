import {
  Tile,
  ClaimOptions,
} from './types.js';

export type BotClaimResult =
  | 'hu'
  | 'kong'
  | 'pong'
  | { type: 'chow'; tiles: Tile[] }
  | 'pass';

/**
 * Calculates a heuristic utility score for a tile in the context of the player's current hand.
 * Higher utility indicates higher value to keep in hand (triplets, pairs, connected sequences).
 * Lower utility indicates isolation (isolated honors first, then isolated terminals, then isolated simples).
 */
export function evaluateTileUtility(tile: Tile, hand: Tile[]): number {
  const { suit, value } = tile;

  // 1. Base score by tile classification
  let baseScore = 0;
  const isNumeric = suit === 'tong' || suit === 'tiao' || suit === 'wan';
  const numericVal = typeof value === 'number' ? value : null;

  if (isNumeric && numericVal !== null) {
    if (numericVal === 1 || numericVal === 9) {
      baseScore = 10; // Terminals
    } else if (numericVal === 2 || numericVal === 8) {
      baseScore = 15; // Near-terminals
    } else {
      baseScore = 20; // Middle simples (3-7)
    }
  } else {
    // Honors (winds and dragons)
    baseScore = 0;
  }

  // 2. Multiplicity bonus (identical matching tiles in hand)
  let sameCount = 0;
  for (const t of hand) {
    if (t.suit === suit && t.value === value) {
      sameCount++;
    }
  }

  let multiplicityBonus = 0;
  if (sameCount >= 3) {
    multiplicityBonus = 80; // Triplet or Quad
  } else if (sameCount === 2) {
    multiplicityBonus = 40; // Pair
  }

  // 3. Sequence connection bonus (only for numeric suited tiles)
  let sequenceBonus = 0;
  if (isNumeric && numericVal !== null) {
    const hasMinus1 = hand.some((t) => t.suit === suit && t.value === numericVal - 1);
    const hasPlus1 = hand.some((t) => t.suit === suit && t.value === numericVal + 1);
    const hasMinus2 = hand.some((t) => t.suit === suit && t.value === numericVal - 2);
    const hasPlus2 = hand.some((t) => t.suit === suit && t.value === numericVal + 2);

    if (hasMinus1) sequenceBonus += 25;
    if (hasPlus1) sequenceBonus += 25;
    if (hasMinus2) sequenceBonus += 12;
    if (hasPlus2) sequenceBonus += 12;
  }

  return baseScore + multiplicityBonus + sequenceBonus;
}

/**
 * Evaluates the tiles in hand and chooses the lowest utility tile to discard.
 * Isolated honors (winds, dragons with count 1) -> discarded first.
 * Isolated terminals (1 and 9 with no neighbors) -> discarded next.
 * Connected sequences (proto-chows) and pairs/triplets -> preserved.
 */
export function botChooseDiscard(hand: Tile[]): Tile {
  if (!hand || hand.length === 0) {
    throw new Error('Cannot choose discard from an empty hand');
  }

  if (hand.length === 1) {
    return hand[0];
  }

  let lowestScore = Infinity;
  let chosenTile = hand[0];

  for (const tile of hand) {
    const score = evaluateTileUtility(tile, hand);
    if (score < lowestScore) {
      lowestScore = score;
      chosenTile = tile;
    }
  }

  return chosenTile;
}

/**
 * Autonomous decision engine for claims on an opponent's discard.
 * Evaluates available options in priority order: Hu > Kong > Pong > Chow > Pass.
 */
export function botChooseClaim(
  hand: Tile[],
  discard: Tile,
  options: ClaimOptions
): BotClaimResult {
  if (options.canHu) {
    return 'hu';
  }

  if (options.canKong) {
    return 'kong';
  }

  if (options.canPong) {
    return 'pong';
  }

  if (options.canChow && options.validChows && options.validChows.length > 0) {
    return {
      type: 'chow',
      tiles: options.validChows[0],
    };
  }

  return 'pass';
}
