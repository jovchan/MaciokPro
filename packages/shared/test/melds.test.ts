import { describe, it, expect } from 'vitest';
import {
  canPong,
  canKongFromDiscard,
  getValidChows,
  findConcealedKongs,
  findPromotedKongs,
  areTilesMatching,
} from '../src/index';
import { createTile, Meld } from '../src/types';

describe('Meld Validation', () => {
  const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);

  describe('areTilesMatching', () => {
    it('matches tiles with identical suit and value regardless of index', () => {
      expect(areTilesMatching(t('tong', 3, 0), t('tong', 3, 2))).toBe(true);
      expect(areTilesMatching(t('tong', 3, 0), t('tiao', 3, 0))).toBe(false);
      expect(areTilesMatching(t('tong', 3, 0), t('tong', 4, 0))).toBe(false);
    });
  });

  describe('canPong', () => {
    it('identifies valid Pong (2 matching tiles in hand)', () => {
      const hand = [t('tong', 3, 0), t('tong', 3, 1), t('tiao', 5, 0)];
      expect(canPong(hand, t('tong', 3, 2))).toBe(true);
      expect(canPong(hand, t('tong', 4, 0))).toBe(false);
    });

    it('identifies valid Pong when 3 matching tiles in hand', () => {
      const hand = [t('wind', 'east', 0), t('wind', 'east', 1), t('wind', 'east', 2)];
      expect(canPong(hand, t('wind', 'east', 3))).toBe(true);
    });

    it('rejects Pong if only 1 matching tile in hand', () => {
      const hand = [t('tong', 3, 0), t('tong', 4, 0), t('tiao', 3, 0)];
      expect(canPong(hand, t('tong', 3, 1))).toBe(false);
    });
  });

  describe('canKongFromDiscard', () => {
    it('identifies valid Melded Kong (3 matching tiles in hand)', () => {
      const hand = [t('tong', 7, 0), t('tong', 7, 1), t('tong', 7, 2), t('tiao', 1, 0)];
      expect(canKongFromDiscard(hand, t('tong', 7, 3))).toBe(true);
      expect(canKongFromDiscard(hand, t('tong', 8, 0))).toBe(false);
    });

    it('rejects Kong from discard if fewer than 3 matching tiles', () => {
      const hand = [t('dragon', 'red', 0), t('dragon', 'red', 1)];
      expect(canKongFromDiscard(hand, t('dragon', 'red', 2))).toBe(false);
    });
  });

  describe('getValidChows', () => {
    it('permits Chow only from the left player and strictly in 4P mode', () => {
      const hand = [t('tiao', 2, 0), t('tiao', 3, 0), t('tong', 9, 0)];
      const discard = t('tiao', 4, 0);

      // Valid: 4P and from left
      const chows4P = getValidChows(hand, discard, true, '4P');
      expect(chows4P).toHaveLength(1);
      expect(chows4P[0].map((x) => x.value)).toEqual([2, 3]);

      // Invalid: not from left player
      expect(getValidChows(hand, discard, false, '4P')).toHaveLength(0);

      // Invalid: 3P mode disables Chow completely
      expect(getValidChows(hand, discard, true, '3P')).toHaveLength(0);
    });

    it('identifies multiple valid Chow combinations for a discard', () => {
      // Discard is 5-tong. Hand has 3, 4, 6, 7-tong.
      // Combinations: [3, 4] with 5, [4, 6] with 5, [6, 7] with 5.
      const hand = [
        t('tong', 3, 0),
        t('tong', 4, 0),
        t('tong', 6, 0),
        t('tong', 7, 0),
      ];
      const discard = t('tong', 5, 0);
      const chows = getValidChows(hand, discard, true, '4P');
      expect(chows).toHaveLength(3);
      expect(chows[0].map((x) => x.value)).toEqual([3, 4]);
      expect(chows[1].map((x) => x.value)).toEqual([4, 6]);
      expect(chows[2].map((x) => x.value)).toEqual([6, 7]);
    });

    it('handles boundary values 1 and 9 correctly', () => {
      // Discard is 1: only (2, 3) can chow
      const hand1 = [t('wan', 2, 0), t('wan', 3, 0), t('wan', 4, 0)];
      const chows1 = getValidChows(hand1, t('wan', 1, 0), true, '4P');
      expect(chows1).toHaveLength(1);
      expect(chows1[0].map((x) => x.value)).toEqual([2, 3]);

      // Discard is 9: only (7, 8) can chow
      const hand9 = [t('wan', 7, 0), t('wan', 8, 0)];
      const chows9 = getValidChows(hand9, t('wan', 9, 0), true, '4P');
      expect(chows9).toHaveLength(1);
      expect(chows9[0].map((x) => x.value)).toEqual([7, 8]);
    });

    it('rejects Chow on honor tiles (winds and dragons)', () => {
      const hand = [t('wind', 'east', 0), t('wind', 'south', 0)];
      expect(getValidChows(hand, t('wind', 'west', 0), true, '4P')).toHaveLength(0);

      const dragonHand = [t('dragon', 'red', 0), t('dragon', 'green', 0)];
      expect(getValidChows(dragonHand, t('dragon', 'white', 0), true, '4P')).toHaveLength(0);
    });

    it('deduplicates Chow options when hand contains duplicate tiles', () => {
      const hand = [
        t('tong', 2, 0),
        t('tong', 2, 1),
        t('tong', 3, 0),
      ];
      const chows = getValidChows(hand, t('tong', 4, 0), true, '4P');
      expect(chows).toHaveLength(1);
      expect(chows[0].map((x) => x.value)).toEqual([2, 3]);
    });
  });

  describe('findConcealedKongs', () => {
    it('detects concealed Kongs in hand', () => {
      const hand = [
        t('wind', 'east', 0),
        t('wind', 'east', 1),
        t('wind', 'east', 2),
        t('wind', 'east', 3),
        t('tong', 1, 0),
      ];
      const kongs = findConcealedKongs(hand);
      expect(kongs).toHaveLength(1);
      expect(kongs[0]).toHaveLength(4);
      expect(kongs[0].every((tile) => tile.suit === 'wind' && tile.value === 'east')).toBe(true);
    });

    it('detects multiple concealed Kongs in hand', () => {
      const hand = [
        t('tiao', 1, 0),
        t('tiao', 1, 1),
        t('tiao', 1, 2),
        t('tiao', 1, 3),
        t('dragon', 'green', 0),
        t('dragon', 'green', 1),
        t('dragon', 'green', 2),
        t('dragon', 'green', 3),
        t('tong', 9, 0),
      ];
      const kongs = findConcealedKongs(hand);
      expect(kongs).toHaveLength(2);
    });

    it('returns empty array when hand has no 4 matching tiles', () => {
      const hand = [
        t('tong', 1, 0),
        t('tong', 1, 1),
        t('tong', 1, 2),
        t('tong', 2, 0),
      ];
      expect(findConcealedKongs(hand)).toHaveLength(0);
    });
  });

  describe('findPromotedKongs', () => {
    it('finds promoted Kong when holding matching 4th tile to an exposed Pong', () => {
      const hand = [t('tong', 5, 3), t('tiao', 2, 0)];
      const exposedMelds: Meld[] = [
        {
          type: 'pong',
          tiles: [t('tong', 5, 0), t('tong', 5, 1), t('tong', 5, 2)],
          sourceSeat: 1,
        },
      ];

      const promoted = findPromotedKongs(hand, exposedMelds);
      expect(promoted).toHaveLength(1);
      expect(promoted[0].tile.id).toBe('tong-5-3');
      expect(promoted[0].meld.type).toBe('pong');
    });

    it('ignores non-pong exposed melds', () => {
      const hand = [t('tong', 5, 3)];
      const exposedMelds: Meld[] = [
        {
          type: 'chow',
          tiles: [t('tong', 4, 0), t('tong', 5, 0), t('tong', 6, 0)],
        },
        {
          type: 'kong',
          tiles: [t('tong', 5, 0), t('tong', 5, 1), t('tong', 5, 2), t('tong', 5, 3)],
        },
      ];

      const promoted = findPromotedKongs(hand, exposedMelds);
      expect(promoted).toHaveLength(0);
    });

    it('returns empty when hand has no matching tile for exposed Pong', () => {
      const hand = [t('tong', 6, 0), t('tiao', 2, 0)];
      const exposedMelds: Meld[] = [
        {
          type: 'pong',
          tiles: [t('tong', 5, 0), t('tong', 5, 1), t('tong', 5, 2)],
        },
      ];

      const promoted = findPromotedKongs(hand, exposedMelds);
      expect(promoted).toHaveLength(0);
    });
  });
});
