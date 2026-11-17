import { describe, it, expect } from 'vitest';
import { isWinningHand, checkAutoHu } from '../src/evaluator';
import { createTile, Meld } from '../src/types';

describe('Winning Hand (Hu) Evaluator', () => {
  const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);

  it('validates a standard 4-meld + 1-pair concealed hand (14 tiles)', () => {
    const hand = [
      // Chow: 1-2-3 Tong
      t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0),
      // Chow: 4-5-6 Tong
      t('tong', 4, 0), t('tong', 5, 0), t('tong', 6, 0),
      // Pong: 7-7-7 Tiao
      t('tiao', 7, 0), t('tiao', 7, 1), t('tiao', 7, 2),
      // Pong: East-East-East
      t('wind', 'east', 0), t('wind', 'east', 1), t('wind', 'east', 2),
      // Pair: Red Dragon
      t('dragon', 'red', 0), t('dragon', 'red', 1)
    ];
    expect(isWinningHand(hand, [])).toBe(true);
  });

  it('validates hand with exposed Kongs (hand size > 14 tiles)', () => {
    // 1 exposed Kong (4 tiles) + 3 concealed melds (9 tiles) + 1 pair (2 tiles) = 15 tiles total
    const exposedKong: Meld = {
      type: 'kong',
      tiles: [t('tong', 9, 0), t('tong', 9, 1), t('tong', 9, 2), t('tong', 9, 3)],
      sourceSeat: 1
    };
    const hand = [
      t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0),
      t('tiao', 2, 0), t('tiao', 3, 0), t('tiao', 4, 0),
      t('wind', 'south', 0), t('wind', 'south', 1), t('wind', 'south', 2),
      t('dragon', 'white', 0), t('dragon', 'white', 1)
    ];
    expect(isWinningHand(hand, [exposedKong])).toBe(true);
  });

  it('validates hands with multiple Kongs (16, 17, and 18 tiles total)', () => {
    const kong1: Meld = {
      type: 'kong',
      tiles: [t('tong', 1, 0), t('tong', 1, 1), t('tong', 1, 2), t('tong', 1, 3)],
      sourceSeat: 1,
    };
    const kong2: Meld = {
      type: 'kong',
      tiles: [t('tiao', 9, 0), t('tiao', 9, 1), t('tiao', 9, 2), t('tiao', 9, 3)],
      sourceSeat: 2,
    };
    const kong3: Meld = {
      type: 'kong',
      tiles: [t('wind', 'north', 0), t('wind', 'north', 1), t('wind', 'north', 2), t('wind', 'north', 3)],
      sourceSeat: 3,
    };
    const kong4: Meld = {
      type: 'kong',
      tiles: [t('dragon', 'green', 0), t('dragon', 'green', 1), t('dragon', 'green', 2), t('dragon', 'green', 3)],
      sourceSeat: 1,
    };

    // 2 Kongs: 8 concealed tiles + 2 kongs (8 tiles) = 16 tiles total
    const hand2Kongs = [
      t('wan', 2, 0), t('wan', 3, 0), t('wan', 4, 0), // Chow
      t('tong', 5, 0), t('tong', 5, 1), t('tong', 5, 2), // Pong
      t('dragon', 'red', 0), t('dragon', 'red', 1), // Pair
    ];
    expect(isWinningHand(hand2Kongs, [kong1, kong2])).toBe(true);

    // 3 Kongs: 5 concealed tiles + 3 kongs (12 tiles) = 17 tiles total
    const hand3Kongs = [
      t('wan', 7, 0), t('wan', 8, 0), t('wan', 9, 0), // Chow
      t('dragon', 'red', 0), t('dragon', 'red', 1), // Pair
    ];
    expect(isWinningHand(hand3Kongs, [kong1, kong2, kong3])).toBe(true);

    // 4 Kongs: 2 concealed tiles (pair only) + 4 kongs (16 tiles) = 18 tiles total
    const hand4Kongs = [
      t('dragon', 'red', 0), t('dragon', 'red', 1), // Pair
    ];
    expect(isWinningHand(hand4Kongs, [kong1, kong2, kong3, kong4])).toBe(true);
  });

  it('rejects hands with incorrect tile count for exposed melds', () => {
    const exposedPong: Meld = {
      type: 'pong',
      tiles: [t('tong', 1, 0), t('tong', 1, 1), t('tong', 1, 2)],
      sourceSeat: 1,
    };
    // With 1 exposed meld, concealed hand needs 3 * 3 + 2 = 11 tiles.
    // 10 tiles (too few)
    const shortHand = [
      t('tong', 2, 0), t('tong', 3, 0), t('tong', 4, 0),
      t('tiao', 5, 0), t('tiao', 6, 0), t('tiao', 7, 0),
      t('wind', 'west', 0), t('wind', 'west', 1), t('wind', 'west', 2),
      t('dragon', 'red', 0),
    ];
    expect(isWinningHand(shortHand, [exposedPong])).toBe(false);

    // 12 tiles (too many)
    const longHand = [...shortHand, t('dragon', 'red', 1), t('dragon', 'red', 2)];
    expect(isWinningHand(longHand, [exposedPong])).toBe(false);

    // More than 4 exposed melds
    expect(isWinningHand([t('dragon', 'red', 0), t('dragon', 'red', 1)], [
      exposedPong, exposedPong, exposedPong, exposedPong, exposedPong
    ])).toBe(false);
  });

  it('rejects incomplete or invalid hands', () => {
    const hand = [
      t('tong', 1, 0), t('tong', 2, 0), t('tong', 4, 0), // broken chow
      t('tiao', 1, 0), t('tiao', 2, 0), t('tiao', 3, 0),
      t('tiao', 7, 0), t('tiao', 7, 1), t('tiao', 7, 2),
      t('wind', 'east', 0), t('wind', 'east', 1), t('wind', 'east', 2),
      t('dragon', 'red', 0), t('dragon', 'red', 1)
    ];
    expect(isWinningHand(hand, [])).toBe(false);

    // Broken pair (different dragons)
    const handBrokenPair = [
      t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0),
      t('tong', 4, 0), t('tong', 5, 0), t('tong', 6, 0),
      t('tiao', 7, 0), t('tiao', 7, 1), t('tiao', 7, 2),
      t('wind', 'east', 0), t('wind', 'east', 1), t('wind', 'east', 2),
      t('dragon', 'red', 0), t('dragon', 'white', 0)
    ];
    expect(isWinningHand(handBrokenPair, [])).toBe(false);
  });

  it('strictly forbids winds and dragons from forming sequences (chows)', () => {
    // East-South-West is NOT a sequence
    const handWithWindSeq = [
      t('wind', 'east', 0), t('wind', 'south', 0), t('wind', 'west', 0), // Invalid sequence!
      t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0),
      t('tiao', 4, 0), t('tiao', 5, 0), t('tiao', 6, 0),
      t('wan', 7, 0), t('wan', 8, 0), t('wan', 9, 0),
      t('dragon', 'red', 0), t('dragon', 'red', 1)
    ];
    expect(isWinningHand(handWithWindSeq, [])).toBe(false);

    // Red-Green-White dragon is NOT a sequence
    const handWithDragonSeq = [
      t('dragon', 'red', 0), t('dragon', 'green', 0), t('dragon', 'white', 0), // Invalid sequence!
      t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0),
      t('tiao', 4, 0), t('tiao', 5, 0), t('tiao', 6, 0),
      t('wan', 7, 0), t('wan', 8, 0), t('wan', 9, 0),
      t('wind', 'north', 0), t('wind', 'north', 1)
    ];
    expect(isWinningHand(handWithDragonSeq, [])).toBe(false);
  });

  it('handles complex overlapping groupings (triplets vs sequences)', () => {
    // 1-1-1-2-2-2-3-3-3 Tong can be (1-1-1, 2-2-2, 3-3-3) or (1-2-3, 1-2-3, 1-2-3)
    const hand = [
      t('tong', 1, 0), t('tong', 1, 1), t('tong', 1, 2),
      t('tong', 2, 0), t('tong', 2, 1), t('tong', 2, 2),
      t('tong', 3, 0), t('tong', 3, 1), t('tong', 3, 2),
      t('tiao', 5, 0), t('tiao', 6, 0), t('tiao', 7, 0),
      t('dragon', 'green', 0), t('dragon', 'green', 1),
    ];
    expect(isWinningHand(hand, [])).toBe(true);

    // 4 of a kind in concealed hand used as triplet + chow
    // e.g. 1-1-1-1, 2, 3 Tong -> (1-1-1) pong and (1-2-3) chow
    const hand4OfAKind = [
      t('tong', 1, 0), t('tong', 1, 1), t('tong', 1, 2), t('tong', 1, 3),
      t('tong', 2, 0), t('tong', 3, 0),
      t('tiao', 4, 0), t('tiao', 5, 0), t('tiao', 6, 0),
      t('wind', 'south', 0), t('wind', 'south', 1), t('wind', 'south', 2),
      t('dragon', 'white', 0), t('dragon', 'white', 1),
    ];
    expect(isWinningHand(hand4OfAKind, [])).toBe(true);
  });

  it('triggers checkAutoHu immediately on incoming winning tile', () => {
    const hand13 = [
      t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0),
      t('tong', 4, 0), t('tong', 5, 0), t('tong', 6, 0),
      t('tiao', 7, 0), t('tiao', 7, 1), t('tiao', 7, 2),
      t('wind', 'east', 0), t('wind', 'east', 1), t('wind', 'east', 2),
      t('dragon', 'red', 0)
    ];
    const winningTile = t('dragon', 'red', 1);
    expect(checkAutoHu(hand13, [], winningTile, false)).toBe(true);
    expect(checkAutoHu(hand13, [], t('dragon', 'white', 0), false)).toBe(false);
  });

  it('handles checkAutoHu for self-draw (Tsumo)', () => {
    // 1. Hand already has 14 tiles and winning tile is inside hand
    const hand14 = [
      t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0),
      t('tong', 4, 0), t('tong', 5, 0), t('tong', 6, 0),
      t('tiao', 7, 0), t('tiao', 7, 1), t('tiao', 7, 2),
      t('wind', 'east', 0), t('wind', 'east', 1), t('wind', 'east', 2),
      t('dragon', 'red', 0), t('dragon', 'red', 1)
    ];
    expect(checkAutoHu(hand14, [], t('dragon', 'red', 1), true)).toBe(true);
    expect(checkAutoHu(hand14, [], null, true)).toBe(true);

    // 2. Hand has 13 tiles and drawn tile is passed as newTile
    const hand13 = hand14.slice(0, 13);
    expect(checkAutoHu(hand13, [], t('dragon', 'red', 1), true)).toBe(true);
    expect(checkAutoHu(hand13, [], t('dragon', 'white', 0), true)).toBe(false);
  });

  it('handles checkAutoHu with exposed melds', () => {
    const exposedChow: Meld = {
      type: 'chow',
      tiles: [t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0)],
      sourceSeat: 3,
    };
    // 10 concealed tiles + incoming 11th tile
    const hand10 = [
      t('tong', 4, 0), t('tong', 5, 0), t('tong', 6, 0),
      t('tiao', 7, 0), t('tiao', 7, 1), t('tiao', 7, 2),
      t('wind', 'east', 0), t('wind', 'east', 1), t('wind', 'east', 2),
      t('dragon', 'red', 0)
    ];
    const winningTile = t('dragon', 'red', 1);
    expect(checkAutoHu(hand10, [exposedChow], winningTile, false)).toBe(true);
    expect(checkAutoHu(hand10, [exposedChow], t('dragon', 'green', 0), false)).toBe(false);
  });

  it('validates an all-Pong (Toi-Toi) hand', () => {
    const hand = [
      t('tong', 2, 0), t('tong', 2, 1), t('tong', 2, 2),
      t('tiao', 5, 0), t('tiao', 5, 1), t('tiao', 5, 2),
      t('wan', 8, 0), t('wan', 8, 1), t('wan', 8, 2),
      t('wind', 'west', 0), t('wind', 'west', 1), t('wind', 'west', 2),
      t('dragon', 'green', 0), t('dragon', 'green', 1),
    ];
    expect(isWinningHand(hand, [])).toBe(true);
  });

  it('rejects hands with invalid or unrecognized tiles', () => {
    const invalidHand = [
      { id: 'invalid', suit: 'unknown' as any, value: 99 as any, index: 0 },
      t('tong', 1, 0),
    ];
    expect(isWinningHand(invalidHand, [
      { type: 'pong', tiles: [], sourceSeat: 1 },
      { type: 'pong', tiles: [], sourceSeat: 2 },
      { type: 'pong', tiles: [], sourceSeat: 3 },
      { type: 'pong', tiles: [], sourceSeat: 0 },
    ])).toBe(false);

    // Non-integer tile values
    const nonIntegerHand = [
      { id: 'float', suit: 'tong' as any, value: 1.5 as any, index: 0 },
      { id: 'float2', suit: 'tong' as any, value: 1.5 as any, index: 1 },
    ];
    expect(isWinningHand(nonIntegerHand, [
      { type: 'pong', tiles: [], sourceSeat: 1 },
      { type: 'pong', tiles: [], sourceSeat: 2 },
      { type: 'pong', tiles: [], sourceSeat: 3 },
      { type: 'pong', tiles: [], sourceSeat: 0 },
    ])).toBe(false);
  });

  it('safely handles non-array hand in checkAutoHu', () => {
    expect(checkAutoHu(null as any, [], t('dragon', 'red', 0), false)).toBe(false);
    expect(checkAutoHu(undefined as any, [], t('dragon', 'red', 0), false)).toBe(false);
  });
});

