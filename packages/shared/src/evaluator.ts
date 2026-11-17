import {
  Tile,
  Meld,
} from './types.js';

/**
 * Maps a Tile to an index from 0 to 33:
 *  0 -  8: Tong 1-9
 *  9 - 17: Tiao 1-9
 * 18 - 26: Wan 1-9
 * 27 - 30: Wind (East, South, West, North)
 * 31 - 33: Dragon (Red, Green, White)
 * Returns -1 if the tile is invalid or unrecognized.
 */
function tileToIndex(tile: Tile): number {
  if (!tile || !tile.suit) return -1;
  const { suit, value } = tile;

  if (suit === 'tong') {
    const v = typeof value === 'string' ? parseInt(value, 10) : value;
    if (Number.isInteger(v) && v >= 1 && v <= 9) return v - 1;
    return -1;
  }
  if (suit === 'tiao') {
    const v = typeof value === 'string' ? parseInt(value, 10) : value;
    if (Number.isInteger(v) && v >= 1 && v <= 9) return 9 + (v - 1);
    return -1;
  }
  if (suit === 'wan') {
    const v = typeof value === 'string' ? parseInt(value, 10) : value;
    if (Number.isInteger(v) && v >= 1 && v <= 9) return 18 + (v - 1);
    return -1;
  }
  if (suit === 'wind') {
    switch (value) {
      case 'east': return 27;
      case 'south': return 28;
      case 'west': return 29;
      case 'north': return 30;
      default: return -1;
    }
  }
  if (suit === 'dragon') {
    switch (value) {
      case 'red': return 31;
      case 'green': return 32;
      case 'white': return 33;
      default: return -1;
    }
  }
  return -1;
}

/**
 * Checks whether index i can start a consecutive sequence of 3 numeric tiles.
 * Winds and dragons cannot form sequences.
 * Tong 1-7: 0..6
 * Tiao 1-7: 9..15
 * Wan 1-7: 18..24
 */
function canStartSequence(i: number): boolean {
  return (i >= 0 && i <= 6) || (i >= 9 && i <= 15) || (i >= 18 && i <= 24);
}

/**
 * Recursively partitions tiles into triplets (Pong) or sequences (Chow).
 */
function canPartitionIntoSets(counts: number[], setsNeeded: number): boolean {
  if (setsNeeded === 0) {
    return true;
  }

  // Find the smallest tile index with remaining count > 0
  let firstIdx = -1;
  for (let i = 0; i < 34; i++) {
    if (counts[i] > 0) {
      firstIdx = i;
      break;
    }
  }

  // If no tiles remain but sets are still needed, fail
  if (firstIdx === -1) {
    return false;
  }

  // Option 1: Try forming a Triplet (Pong)
  if (counts[firstIdx] >= 3) {
    counts[firstIdx] -= 3;
    if (canPartitionIntoSets(counts, setsNeeded - 1)) {
      counts[firstIdx] += 3;
      return true;
    }
    counts[firstIdx] += 3;
  }

  // Option 2: Try forming a Sequence (Chow)
  if (
    canStartSequence(firstIdx) &&
    counts[firstIdx + 1] >= 1 &&
    counts[firstIdx + 2] >= 1
  ) {
    counts[firstIdx] -= 1;
    counts[firstIdx + 1] -= 1;
    counts[firstIdx + 2] -= 1;
    if (canPartitionIntoSets(counts, setsNeeded - 1)) {
      counts[firstIdx] += 1;
      counts[firstIdx + 1] += 1;
      counts[firstIdx + 2] += 1;
      return true;
    }
    counts[firstIdx] += 1;
    counts[firstIdx + 1] += 1;
    counts[firstIdx + 2] += 1;
  }

  return false;
}

/**
 * Evaluates whether a Mahjong hand is a winning hand (Hu).
 * Winning condition: exactly 4 melds (Chow / Pong / Kong) + 1 pair.
 * Exposed melds reduce the required concealed melds: M = 4 - exposedMelds.length.
 * The concealed hand must have exactly 3 * M + 2 tiles.
 */
export function isWinningHand(hand: Tile[], exposedMelds: Meld[] = []): boolean {
  if (!Array.isArray(hand)) {
    return false;
  }

  const melds = Array.isArray(exposedMelds) ? exposedMelds : [];
  const M = 4 - melds.length;
  if (M < 0 || M > 4) {
    return false;
  }

  const requiredConcealedTiles = 3 * M + 2;
  if (hand.length !== requiredConcealedTiles) {
    return false;
  }

  // Build tile counts across the 34 tile types
  const counts = new Array<number>(34).fill(0);
  for (const tile of hand) {
    const idx = tileToIndex(tile);
    if (idx === -1) {
      return false;
    }
    counts[idx]++;
  }

  // If M === 0, only 1 pair (2 tiles) is required
  if (M === 0) {
    return counts.some((count) => count === 2);
  }

  // Iterate over each candidate tile type to act as the pair
  for (let p = 0; p < 34; p++) {
    if (counts[p] >= 2) {
      counts[p] -= 2;
      if (canPartitionIntoSets(counts, M)) {
        counts[p] += 2;
        return true;
      }
      counts[p] += 2;
    }
  }

  return false;
}

/**
 * Checks for Auto-Hu trigger upon receiving or drawing a tile.
 *
 * @param hand - The current concealed hand of the player.
 * @param exposedMelds - Already declared melds (Pongs, Kongs, Chows).
 * @param newTile - The incoming tile (discarded by opponent or newly drawn), or null.
 * @param isSelfDraw - True if player drew the tile (Tsumo); false if claiming an opponent's discard (Ron).
 *
 * Behavior:
 * - If isSelfDraw is true:
 *   If the hand already contains newTile (or already has 3*M+2 tiles), evaluate directly.
 *   Otherwise append newTile if provided and evaluate.
 * - If isSelfDraw is false (Ron):
 *   newTile is temporarily appended to hand and evaluated.
 */
export function checkAutoHu(
  hand: Tile[],
  exposedMelds: Meld[] = [],
  newTile: Tile | null = null,
  isSelfDraw: boolean = false
): boolean {
  const safeHand = Array.isArray(hand) ? hand : [];
  let candidateHand: Tile[];

  if (isSelfDraw) {
    if (newTile) {
      const melds = Array.isArray(exposedMelds) ? exposedMelds : [];
      const requiredConcealed = 3 * (4 - melds.length) + 2;
      const alreadyInHand =
        safeHand.length === requiredConcealed ||
        safeHand.some((t) => t.id === newTile.id);
      candidateHand = alreadyInHand ? safeHand : [...safeHand, newTile];
    } else {
      candidateHand = safeHand;
    }
  } else {
    candidateHand = newTile ? [...safeHand, newTile] : safeHand;
  }

  return isWinningHand(candidateHand, exposedMelds);
}
