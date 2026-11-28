import {
  type Tile,
  botChooseDiscard,
  evaluateTileUtility,
  sortTiles,
} from '@mahcok/shared';

export type DiscardReasonKey = 'isolated_honor' | 'isolated_terminal' | 'isolated_tile';

export interface HandGuideAnalysis {
  pongs: Tile[][];
  chows: Tile[][];
  pairs: Tile[][];
  recommendedDiscardTile: Tile | null;
  discardReasonKey: DiscardReasonKey | null;
}

function isNumericSuit(suit: Tile['suit']): boolean {
  return suit === 'tong' || suit === 'tiao' || suit === 'wan';
}

function classifyDiscardReason(tile: Tile, hand: Tile[]): DiscardReasonKey {
  const utility = evaluateTileUtility(tile, hand);

  if ((tile.suit === 'wind' || tile.suit === 'dragon') && utility < 40) {
    return 'isolated_honor';
  }

  if ((tile.value === 1 || tile.value === 9) && utility <= 10) {
    return 'isolated_terminal';
  }

  return 'isolated_tile';
}

export function analyzeBeginnerHand(hand: Tile[]): HandGuideAnalysis {
  if (hand.length === 0) {
    return {
      pongs: [],
      chows: [],
      pairs: [],
      recommendedDiscardTile: null,
      discardReasonKey: null,
    };
  }

  // 1. Sort a working copy without mutating the input array
  const pool = sortTiles(hand);

  // 2. Extract pongs first (3 identical suit + value); any 4th copy stays in the pool
  const pongs: Tile[][] = [];
  const afterPongs: Tile[] = [];
  let i = 0;
  while (i < pool.length) {
    let j = i + 1;
    while (
      j < pool.length &&
      pool[j].suit === pool[i].suit &&
      pool[j].value === pool[i].value
    ) {
      j++;
    }

    let cursor = i;
    while (j - cursor >= 3) {
      pongs.push([pool[cursor], pool[cursor + 1], pool[cursor + 2]]);
      cursor += 3;
    }
    while (cursor < j) {
      afterPongs.push(pool[cursor]);
      cursor++;
    }

    i = j;
  }

  // 3. Extract chows from remaining numeric tiles (consecutive v, v+1, v+2 of same suit)
  const chows: Tile[][] = [];
  const usedInChows = new Set<number>();

  for (let idx = 0; idx < afterPongs.length; idx++) {
    if (usedInChows.has(idx)) continue;
    const first = afterPongs[idx];
    if (!isNumericSuit(first.suit) || typeof first.value !== 'number') {
      continue;
    }

    let secondIdx = -1;
    let thirdIdx = -1;

    for (let k = idx + 1; k < afterPongs.length; k++) {
      if (usedInChows.has(k)) continue;
      const candidate = afterPongs[k];
      if (candidate.suit !== first.suit) break;
      if (typeof candidate.value !== 'number') continue;

      if (secondIdx === -1 && candidate.value === first.value + 1) {
        secondIdx = k;
      } else if (secondIdx !== -1 && candidate.value === first.value + 2) {
        thirdIdx = k;
        break;
      }
    }

    if (secondIdx !== -1 && thirdIdx !== -1) {
      usedInChows.add(idx);
      usedInChows.add(secondIdx);
      usedInChows.add(thirdIdx);
      chows.push([first, afterPongs[secondIdx], afterPongs[thirdIdx]]);
    }
  }

  // 4. Extract pairs from remaining tiles
  const afterChows = afterPongs.filter((_, idx) => !usedInChows.has(idx));
  const pairs: Tile[][] = [];
  let pairIdx = 0;
  while (pairIdx + 1 < afterChows.length) {
    const current = afterChows[pairIdx];
    const next = afterChows[pairIdx + 1];
    if (current.suit === next.suit && current.value === next.value) {
      pairs.push([current, next]);
      pairIdx += 2;
    } else {
      pairIdx += 1;
    }
  }

  // 5. Recommend the lowest-utility tile to discard
  const recommendedDiscardTile = botChooseDiscard(hand);
  const discardReasonKey = classifyDiscardReason(recommendedDiscardTile, hand);

  return {
    pongs,
    chows,
    pairs,
    recommendedDiscardTile,
    discardReasonKey,
  };
}
