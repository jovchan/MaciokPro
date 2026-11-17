import { describe, it, expect } from 'vitest';
import {
  botChooseDiscard,
  botChooseClaim,
  evaluateTileUtility,
} from '../src/bot';
import { createTile, Tile } from '../src/types';

describe('Bot AI Heuristic', () => {
  const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);

  describe('botChooseDiscard', () => {
    it('discards isolated honor/wind tiles before connected suited tiles', () => {
      const hand = [
        t('tong', 3, 0), t('tong', 4, 0), // connected
        t('tiao', 6, 0), t('tiao', 7, 0), // connected
        t('wind', 'north', 0), // isolated honor
      ];
      const discard = botChooseDiscard(hand);
      expect(discard.suit).toBe('wind');
      expect(discard.value).toBe('north');
    });

    it('discards isolated dragon tiles before connected suited tiles', () => {
      const hand = [
        t('wan', 2, 0), t('wan', 3, 0),
        t('tong', 8, 0), t('tong', 9, 0),
        t('dragon', 'red', 0),
      ];
      const discard = botChooseDiscard(hand);
      expect(discard.suit).toBe('dragon');
      expect(discard.value).toBe('red');
    });

    it('discards isolated honors before isolated terminal tiles', () => {
      const hand = [
        t('tong', 3, 0), t('tong', 4, 0),
        t('tiao', 1, 0), // isolated terminal (no 2, no 3)
        t('wind', 'west', 0), // isolated honor
      ];
      const discard = botChooseDiscard(hand);
      expect(discard.suit).toBe('wind');
      expect(discard.value).toBe('west');
    });

    it('discards isolated terminal tiles before isolated middle tiles', () => {
      const hand = [
        t('tong', 3, 0), t('tong', 4, 0),
        t('wan', 9, 0), // isolated terminal (no 7, 8)
        t('tiao', 5, 0), // isolated middle tile (no 3, 4, 6, 7)
      ];
      const discard = botChooseDiscard(hand);
      expect(discard.suit).toBe('wan');
      expect(discard.value).toBe(9);
    });

    it('preserves pairs of honors over isolated terminal tiles', () => {
      const hand = [
        t('wind', 'east', 0), t('wind', 'east', 1), // pair of honors
        t('tong', 1, 0), // isolated terminal
      ];
      const discard = botChooseDiscard(hand);
      expect(discard.suit).toBe('tong');
      expect(discard.value).toBe(1);
    });

    it('preserves pairs of honors over isolated middle tiles', () => {
      const hand = [
        t('dragon', 'green', 0), t('dragon', 'green', 1), // pair of dragons
        t('tong', 5, 0), // isolated middle
      ];
      const discard = botChooseDiscard(hand);
      expect(discard.suit).toBe('tong');
      expect(discard.value).toBe(5);
    });

    it('preserves triplets over isolated tiles', () => {
      const hand = [
        t('tiao', 3, 0), t('tiao', 3, 1), t('tiao', 3, 2), // triplet
        t('wan', 1, 0), // isolated terminal
      ];
      const discard = botChooseDiscard(hand);
      expect(discard.suit).toBe('wan');
      expect(discard.value).toBe(1);
    });

    it('preserves gap (kanchan) connections over completely isolated terminals', () => {
      const hand = [
        t('tong', 2, 0), t('tong', 4, 0), // gap connection (kanchan)
        t('wan', 9, 0), // completely isolated terminal
      ];
      const discard = botChooseDiscard(hand);
      expect(discard.suit).toBe('wan');
      expect(discard.value).toBe(9);
    });

    it('returns the single tile when hand has only one tile', () => {
      const hand = [t('tong', 5, 0)];
      const discard = botChooseDiscard(hand);
      expect(discard).toEqual(hand[0]);
    });

    it('throws error when choosing discard from an empty hand', () => {
      expect(() => botChooseDiscard([])).toThrow('Cannot choose discard from an empty hand');
    });
  });

  describe('evaluateTileUtility', () => {
    it('ranks utility correctly: isolated honor < isolated terminal < isolated middle < connected < pair < triplet', () => {
      const testHand = [
        t('wind', 'east', 0), // isolated honor
        t('wan', 1, 0), // isolated terminal
        t('wan', 5, 0), // isolated middle
        t('tong', 7, 0), t('tong', 8, 0), // proto-chow
        t('tiao', 2, 0), t('tiao', 2, 1), // pair
        t('dragon', 'white', 0), t('dragon', 'white', 1), t('dragon', 'white', 2), // triplet
      ];

      const uHonor = evaluateTileUtility(testHand[0], testHand);
      const uTerminal = evaluateTileUtility(testHand[1], testHand);
      const uMiddle = evaluateTileUtility(testHand[2], testHand);
      const uConnected = evaluateTileUtility(testHand[3], testHand);
      const uPair = evaluateTileUtility(testHand[5], testHand);
      const uTriplet = evaluateTileUtility(testHand[7], testHand);

      expect(uHonor).toBeLessThan(uTerminal);
      expect(uTerminal).toBeLessThan(uMiddle);
      expect(uMiddle).toBeLessThan(uConnected);
      expect(uConnected).toBeLessThan(uPair);
      expect(uPair).toBeLessThan(uTriplet);
    });
  });

  describe('botChooseClaim', () => {
    it('chooses to claim Pong when holding a pair', () => {
      const hand = [t('tong', 5, 0), t('tong', 5, 1), t('tiao', 1, 0)];
      const discard = t('tong', 5, 2);
      const action = botChooseClaim(hand, discard, {
        canPong: true,
        canKong: false,
        canChow: false,
        validChows: [],
      });
      expect(action).toBe('pong');
    });

    it('chooses Kong when canKong is true (prioritized over Pong)', () => {
      const hand = [t('tong', 5, 0), t('tong', 5, 1), t('tong', 5, 2)];
      const discard = t('tong', 5, 3);
      const action = botChooseClaim(hand, discard, {
        canPong: true,
        canKong: true,
        canChow: false,
        validChows: [],
      });
      expect(action).toBe('kong');
    });

    it('chooses Chow when canChow is true and validChows is provided', () => {
      const hand = [t('tong', 3, 0), t('tong', 4, 0), t('wan', 9, 0)];
      const discard = t('tong', 2, 0);
      const candidateChow = [t('tong', 3, 0), t('tong', 4, 0)];
      const action = botChooseClaim(hand, discard, {
        canPong: false,
        canKong: false,
        canChow: true,
        validChows: [candidateChow],
      });
      expect(action).toEqual({
        type: 'chow',
        tiles: candidateChow,
      });
    });

    it('passes when canChow is true but validChows is empty', () => {
      const hand = [t('tong', 3, 0), t('tong', 4, 0)];
      const discard = t('tong', 2, 0);
      const action = botChooseClaim(hand, discard, {
        canPong: false,
        canKong: false,
        canChow: true,
        validChows: [],
      });
      expect(action).toBe('pass');
    });

    it('chooses Hu when canHu is true (highest priority win)', () => {
      const hand = [t('tong', 1, 0), t('tong', 2, 0)];
      const discard = t('tong', 3, 0);
      const action = botChooseClaim(hand, discard, {
        canHu: true,
        canPong: true,
        canKong: false,
        canChow: true,
        validChows: [[t('tong', 1, 0), t('tong', 2, 0)]],
      });
      expect(action).toBe('hu');
    });

    it('passes when no action is advantageous', () => {
      const hand = [t('tong', 1, 0), t('tiao', 9, 0)];
      const discard = t('wan', 4, 0);
      const action = botChooseClaim(hand, discard, {
        canPong: false,
        canKong: false,
        canChow: false,
        validChows: [],
      });
      expect(action).toBe('pass');
    });
  });
});
