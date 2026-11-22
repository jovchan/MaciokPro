import { describe, it, expect } from 'vitest';
import { generateDeck, dealInitialHands, rollDice, shuffleDeck, sortTiles } from '../src/deck';
import { isValidTileId, createTile } from '../src/types';

describe('Deck Generation and Deal', () => {
  it('generates 136 tiles for 4-Player mode', () => {
    const deck = generateDeck('4P');
    expect(deck).toHaveLength(136);
    expect(deck.filter(t => t.suit === 'wan')).toHaveLength(36);
    expect(deck.filter(t => t.suit === 'tong')).toHaveLength(36);
    expect(deck.filter(t => t.suit === 'tiao')).toHaveLength(36);
    expect(deck.filter(t => t.suit === 'wind')).toHaveLength(16);
    expect(deck.filter(t => t.suit === 'dragon')).toHaveLength(12);

    // Verify all tile IDs are valid
    for (const tile of deck) {
      expect(isValidTileId(tile.id)).toBe(true);
      expect(tile.index).toBeGreaterThanOrEqual(0);
      expect(tile.index).toBeLessThanOrEqual(3);
    }
  });

  it('generates 100 tiles for 3-Player mode with Wan suit completely excluded', () => {
    const deck = generateDeck('3P');
    expect(deck).toHaveLength(100);
    expect(deck.filter(t => t.suit === 'wan')).toHaveLength(0);
    expect(deck.filter(t => t.suit === 'tong')).toHaveLength(36);
    expect(deck.filter(t => t.suit === 'tiao')).toHaveLength(36);
    expect(deck.filter(t => t.suit === 'wind')).toHaveLength(16);
    expect(deck.filter(t => t.suit === 'dragon')).toHaveLength(12);
  });

  it('deals 14 tiles to dealer and 13 to others', () => {
    const deck = generateDeck('4P');
    const { hands, wall, dealerSeat } = dealInitialHands(deck, 4, 0);
    expect(dealerSeat).toBe(0);
    expect(hands[dealerSeat]).toHaveLength(14);
    expect(hands[1]).toHaveLength(13);
    expect(hands[2]).toHaveLength(13);
    expect(hands[3]).toHaveLength(13);
    expect(wall).toHaveLength(136 - (14 + 13 * 3));

    // Ensure all tiles are accounted for with no duplicates
    const allTileIds = new Set<string>();
    for (const seat of [0, 1, 2, 3]) {
      for (const tile of hands[seat]) {
        expect(allTileIds.has(tile.id)).toBe(false);
        allTileIds.add(tile.id);
      }
    }
    for (const tile of wall) {
      expect(allTileIds.has(tile.id)).toBe(false);
      allTileIds.add(tile.id);
    }
    expect(allTileIds.size).toBe(136);
  });

  it('deals correctly for 3-Player mode with non-zero dealerSeat', () => {
    const deck = generateDeck('3P');
    const { hands, wall, dealerSeat } = dealInitialHands(deck, 3, 2);
    expect(dealerSeat).toBe(2);
    expect(hands[2]).toHaveLength(14);
    expect(hands[0]).toHaveLength(13);
    expect(hands[1]).toHaveLength(13);
    expect(wall).toHaveLength(100 - (14 + 13 * 2)); // 60
    expect(wall.length).toBe(60);

    const allTileIds = new Set<string>();
    for (const seat of [0, 1, 2]) {
      for (const tile of hands[seat]) {
        expect(allTileIds.has(tile.id)).toBe(false);
        allTileIds.add(tile.id);
      }
    }
    for (const tile of wall) {
      expect(allTileIds.has(tile.id)).toBe(false);
      allTileIds.add(tile.id);
    }
    expect(allTileIds.size).toBe(100);
  });

  it('deals in 4-4-4-1 batch pattern starting from dealer', () => {
    // Construct a tracked deck to verify the deal sequence
    const deck = generateDeck('4P');
    const { hands, wall, dealerSeat } = dealInitialHands(deck, 4, 1);
    expect(dealerSeat).toBe(1);

    // Dealer (seat 1):
    // Round 1 (4 tiles): deck[0..3]
    // Round 2 (4 tiles): deck[16..19]
    // Round 3 (4 tiles): deck[32..35]
    // Round 4 (1 tile):  deck[48]
    // Final draw (1 tile): deck[52]
    expect(hands[1].slice(0, 4)).toEqual(deck.slice(0, 4));
    expect(hands[2].slice(0, 4)).toEqual(deck.slice(4, 8));
    expect(hands[3].slice(0, 4)).toEqual(deck.slice(8, 12));
    expect(hands[0].slice(0, 4)).toEqual(deck.slice(12, 16));

    expect(hands[1].slice(4, 8)).toEqual(deck.slice(16, 20));
    expect(hands[1].slice(8, 12)).toEqual(deck.slice(32, 36));
    expect(hands[1][12]).toEqual(deck[48]);
    expect(hands[1][13]).toEqual(deck[52]);

    expect(wall).toEqual(deck.slice(53));
  });

  it('rolls 2 dice returning values between 2 and 12', () => {
    for (let i = 0; i < 50; i++) {
      const [d1, d2] = rollDice();
      expect(d1).toBeGreaterThanOrEqual(1);
      expect(d1).toBeLessThanOrEqual(6);
      expect(d2).toBeGreaterThanOrEqual(1);
      expect(d2).toBeLessThanOrEqual(6);
      const sum = d1 + d2;
      expect(sum).toBeGreaterThanOrEqual(2);
      expect(sum).toBeLessThanOrEqual(12);
    }
  });

  it('shuffles deck deterministically with a seed', () => {
    const deck = generateDeck('4P');
    const shuffled1 = shuffleDeck(deck, 42);
    const shuffled2 = shuffleDeck(deck, 42);
    const shuffled3 = shuffleDeck(deck, 999);

    expect(shuffled1).toHaveLength(136);
    expect(shuffled1.map(t => t.id)).toEqual(shuffled2.map(t => t.id));
    expect(shuffled1.map(t => t.id)).not.toEqual(shuffled3.map(t => t.id));

    // Does not mutate the original deck
    expect(deck[0].id).toBe('tong-1-0');
  });

  it('shuffles deck randomly without a seed and preserves all tiles', () => {
    const deck = generateDeck('4P');
    const shuffled = shuffleDeck(deck);

    expect(shuffled).toHaveLength(136);
    const originalIds = new Set(deck.map(t => t.id));
    const shuffledIds = new Set(shuffled.map(t => t.id));
    expect(shuffledIds).toEqual(originalIds);
  });

  it('throws error when deck has insufficient tiles to deal initial hands', () => {
    const deck = generateDeck('4P').slice(0, 52); // 4P needs 4 * 13 + 1 = 53 tiles
    expect(() => dealInitialHands(deck, 4, 0)).toThrow(
      'Insufficient tiles to deal initial hands: expected at least 53, got 52'
    );

    const deck3P = generateDeck('3P').slice(0, 39); // 3P needs 3 * 13 + 1 = 40 tiles
    expect(() => dealInitialHands(deck3P, 3, 0)).toThrow(
      'Insufficient tiles to deal initial hands: expected at least 40, got 39'
    );
  });

  describe('sortTiles', () => {
    const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);

    it('sorts mixed tiles into standard Mahjong suit priority (tong -> tiao -> wan -> wind -> dragon) and ascending value', () => {
      const mixed = [
        t('dragon', 'white'),
        t('wan', 9),
        t('tiao', 5),
        t('wind', 'north'),
        t('tong', 8),
        t('dragon', 'red'),
        t('wan', 1),
        t('tong', 2),
        t('wind', 'east'),
        t('tiao', 1),
      ];

      const sorted = sortTiles(mixed);
      const expectedIds = [
        'tong-2-0',
        'tong-8-0',
        'tiao-1-0',
        'tiao-5-0',
        'wan-1-0',
        'wan-9-0',
        'wind-east-0',
        'wind-north-0',
        'dragon-red-0',
        'dragon-white-0',
      ];

      expect(sorted.map(tile => tile.id)).toEqual(expectedIds);
    });

    it('sorts winds in order: east -> south -> west -> north', () => {
      const winds = [
        t('wind', 'north'),
        t('wind', 'west'),
        t('wind', 'south'),
        t('wind', 'east'),
      ];

      const sorted = sortTiles(winds);
      expect(sorted.map(tile => tile.value)).toEqual(['east', 'south', 'west', 'north']);
    });

    it('sorts dragons in order: red -> green -> white', () => {
      const dragons = [
        t('dragon', 'white'),
        t('dragon', 'red'),
        t('dragon', 'green'),
      ];

      const sorted = sortTiles(dragons);
      expect(sorted.map(tile => tile.value)).toEqual(['red', 'green', 'white']);
    });

    it('preserves tile objects and sorts identical tiles by copy index', () => {
      const identical = [
        t('tong', 5, 3),
        t('tong', 5, 0),
        t('tong', 5, 2),
        t('tong', 5, 1),
      ];

      const sorted = sortTiles(identical);
      expect(sorted.map(tile => tile.id)).toEqual([
        'tong-5-0',
        'tong-5-1',
        'tong-5-2',
        'tong-5-3',
      ]);
    });

    it('returns a new array and does not mutate the input array', () => {
      const original = [t('tiao', 9), t('tong', 1)];
      const originalCopy = [...original];
      const sorted = sortTiles(original);

      expect(sorted).not.toBe(original);
      expect(original).toEqual(originalCopy);
      expect(sorted[0].suit).toBe('tong');
      expect(sorted[1].suit).toBe('tiao');
    });

    it('handles empty hand cleanly', () => {
      expect(sortTiles([])).toEqual([]);
    });
  });
});
