import { describe, it, expect } from 'vitest';
import { createTile, type Tile } from '@mahcok/shared';
import { analyzeBeginnerHand } from '../src/utils/handGuideAnalyzer';

describe('analyzeBeginnerHand', () => {
  it('returns empty groups and null discard recommendation for an empty hand', () => {
    const result = analyzeBeginnerHand([]);

    expect(result).toEqual({
      pongs: [],
      chows: [],
      pairs: [],
      recommendedDiscardTile: null,
      discardReasonKey: null,
    });
  });

  it('detects pongs, chows, and pairs with zero overlapping tile IDs across groups', () => {
    const hand: Tile[] = [
      createTile('wind', 'east', 0),
      createTile('tong', 3, 0),
      createTile('tiao', 5, 0),
      createTile('wind', 'east', 1),
      createTile('tong', 1, 0),
      createTile('tiao', 5, 1),
      createTile('wind', 'east', 2),
      createTile('tong', 2, 0),
      createTile('dragon', 'red', 0),
    ];

    const result = analyzeBeginnerHand(hand);

    expect(result.pongs).toHaveLength(1);
    expect(result.pongs[0].map((t) => t.id)).toEqual([
      'wind-east-0',
      'wind-east-1',
      'wind-east-2',
    ]);

    expect(result.chows).toHaveLength(1);
    expect(result.chows[0].map((t) => t.id)).toEqual([
      'tong-1-0',
      'tong-2-0',
      'tong-3-0',
    ]);

    expect(result.pairs).toHaveLength(1);
    expect(result.pairs[0].map((t) => t.id)).toEqual([
      'tiao-5-0',
      'tiao-5-1',
    ]);

    const groupedIds = [
      ...result.pongs.flat(),
      ...result.chows.flat(),
      ...result.pairs.flat(),
    ].map((t) => t.id);

    expect(new Set(groupedIds).size).toBe(groupedIds.length);
  });

  it('extracts pongs first and leaves a 4th copy available for chows', () => {
    const hand: Tile[] = [
      createTile('tong', 2, 0),
      createTile('tong', 2, 1),
      createTile('tong', 2, 2),
      createTile('tong', 2, 3),
      createTile('tong', 3, 0),
      createTile('tong', 4, 0),
    ];

    const result = analyzeBeginnerHand(hand);

    expect(result.pongs).toHaveLength(1);
    expect(result.chows).toHaveLength(1);
    expect(result.chows[0].map((t) => t.value)).toEqual([2, 3, 4]);
    expect(result.pairs).toHaveLength(0);

    const groupedIds = [...result.pongs.flat(), ...result.chows.flat()].map((t) => t.id);
    expect(new Set(groupedIds).size).toBe(6);
  });

  it('does not mutate the input hand array', () => {
    const hand: Tile[] = [
      createTile('dragon', 'red', 0),
      createTile('tong', 3, 0),
      createTile('tong', 1, 0),
      createTile('tong', 2, 0),
    ];
    const originalOrder = hand.map((t) => t.id);

    analyzeBeginnerHand(hand);

    expect(hand.map((t) => t.id)).toEqual(originalOrder);
  });

  it('recommends an isolated honor tile with discardReasonKey isolated_honor', () => {
    const hand: Tile[] = [
      createTile('tong', 1, 0),
      createTile('tong', 2, 0),
      createTile('tong', 3, 0),
      createTile('tiao', 5, 0),
      createTile('tiao', 5, 1),
      createTile('tong', 9, 0),
      createTile('dragon', 'red', 0),
    ];

    const result = analyzeBeginnerHand(hand);

    expect(result.recommendedDiscardTile?.id).toBe('dragon-red-0');
    expect(result.discardReasonKey).toBe('isolated_honor');
  });

  it('recommends an isolated terminal tile with discardReasonKey isolated_terminal when no isolated honors exist', () => {
    const hand: Tile[] = [
      createTile('tong', 1, 0),
      createTile('tong', 2, 0),
      createTile('tong', 3, 0),
      createTile('tiao', 5, 0),
      createTile('tiao', 5, 1),
      createTile('wan', 5, 0),
      createTile('tong', 9, 0),
    ];

    const result = analyzeBeginnerHand(hand);

    expect(result.recommendedDiscardTile?.id).toBe('tong-9-0');
    expect(result.discardReasonKey).toBe('isolated_terminal');
  });

  it('recommends an isolated middle tile with discardReasonKey isolated_tile when only middle simples are isolated', () => {
    const hand: Tile[] = [
      createTile('tong', 1, 0),
      createTile('tong', 2, 0),
      createTile('tong', 3, 0),
      createTile('tiao', 5, 0),
      createTile('tiao', 5, 1),
      createTile('wan', 5, 0),
    ];

    const result = analyzeBeginnerHand(hand);

    expect(result.recommendedDiscardTile?.id).toBe('wan-5-0');
    expect(result.discardReasonKey).toBe('isolated_tile');
  });
});
