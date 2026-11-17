import { describe, it, expect } from 'vitest';
import { calculateTai } from '../src/scoring';
import { createTile, Meld, Tile } from '../src/types';

describe('Indonesian Tai Calculator', () => {
  const t = (suit: any, val: any, idx = 0): Tile => createTile(suit, val, idx);

  it('calculates standard base win + Tsumo', () => {
    const hand = [
      t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0),
      t('tiao', 4, 0), t('tiao', 5, 0), t('tiao', 6, 0),
      t('wan', 7, 0), t('wan', 8, 0), t('wan', 9, 0),
      t('tong', 5, 0), t('tong', 6, 0), t('tong', 7, 0),
      t('tong', 9, 0), t('tong', 9, 1)
    ];
    const score = calculateTai({
      hand,
      melds: [],
      winningTile: t('tong', 9, 1),
      isTsumo: true,
      seatWind: 'south',
      tableWind: 'east'
    });
    expect(score.totalTai).toBe(2); // Base Win (1) + Tsumo (1)
    expect(score.items).toContainEqual({ name: 'Dasar Menang', tai: 1 });
    expect(score.items).toContainEqual({ name: 'Tsumo (Ambil Sendiri)', tai: 1 });
  });

  it('awards bonuses for Seat Wind, Table Wind, and Dragons', () => {
    const exposedMelds: Meld[] = [
      { type: 'pong', tiles: [t('wind', 'east', 0), t('wind', 'east', 1), t('wind', 'east', 2)], sourceSeat: 1 },
      { type: 'pong', tiles: [t('dragon', 'red', 0), t('dragon', 'red', 1), t('dragon', 'red', 2)], sourceSeat: 2 }
    ];
    const hand = [
      t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0),
      t('tiao', 1, 0), t('tiao', 2, 0), t('tiao', 3, 0),
      t('tong', 8, 0), t('tong', 8, 1)
    ];
    const score = calculateTai({
      hand,
      melds: exposedMelds,
      winningTile: t('tong', 8, 1),
      isTsumo: false,
      seatWind: 'east',
      tableWind: 'east'
    });
    // Base(1) + Seat Wind East(1) + Table Wind East(1) + Red Dragon(1) = 4 Tai
    expect(score.totalTai).toBe(4);
    expect(score.items.map(i => i.name)).toContain('Pong Angin Duduk');
    expect(score.items.map(i => i.name)).toContain('Pong Angin Meja');
    expect(score.items.map(i => i.name)).toContain('Pong Naga Merah');
  });

  it('awards +2 Tai for All Pong (Peng-peng-hu)', () => {
    const melds: Meld[] = [
      { type: 'pong', tiles: [t('tong', 1, 0), t('tong', 1, 1), t('tong', 1, 2)], sourceSeat: 1 },
      { type: 'pong', tiles: [t('tong', 2, 0), t('tong', 2, 1), t('tong', 2, 2)], sourceSeat: 2 },
      { type: 'kong', tiles: [t('tiao', 3, 0), t('tiao', 3, 1), t('tiao', 3, 2), t('tiao', 3, 3)], sourceSeat: 3 }
    ];
    const hand = [
      t('tiao', 5, 0), t('tiao', 5, 1), t('tiao', 5, 2),
      t('dragon', 'white', 0), t('dragon', 'white', 1)
    ];
    const score = calculateTai({
      hand,
      melds,
      winningTile: t('tiao', 5, 2),
      isTsumo: false,
      seatWind: 'west',
      tableWind: 'east'
    });
    expect(score.items).toContainEqual({ name: 'All Pong (Peng-Peng-Hu)', tai: 2 });
  });

  it('awards +4 Tai for Clean Suit (Qing Yi Se) when all tiles are one numeric suit with no honors', () => {
    const hand = [
      t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0),
      t('tong', 4, 0), t('tong', 5, 0), t('tong', 6, 0),
      t('tong', 7, 0), t('tong', 8, 0), t('tong', 9, 0),
      t('tong', 3, 1), t('tong', 4, 1), t('tong', 5, 1),
      t('tong', 9, 1), t('tong', 9, 2)
    ];
    const score = calculateTai({
      hand,
      melds: [],
      winningTile: t('tong', 9, 2),
      isTsumo: false,
      seatWind: 'south',
      tableWind: 'east'
    });
    expect(score.items).toContainEqual({ name: 'Clean Suit (Qing Yi Se)', tai: 4 });
    expect(score.items).not.toContainEqual(expect.objectContaining({ name: 'Semi-Clean (Ban Yi Se)' }));
    expect(score.totalTai).toBe(5); // Base (1) + Clean Suit (4)
  });

  it('awards +2 Tai for Semi-Clean (Ban Yi Se) when tiles consist of 1 numeric suit plus honors', () => {
    const melds: Meld[] = [
      { type: 'pong', tiles: [t('wind', 'south', 0), t('wind', 'south', 1), t('wind', 'south', 2)], sourceSeat: 1 }
    ];
    const hand = [
      t('tiao', 1, 0), t('tiao', 2, 0), t('tiao', 3, 0),
      t('tiao', 4, 0), t('tiao', 5, 0), t('tiao', 6, 0),
      t('tiao', 7, 0), t('tiao', 8, 0), t('tiao', 9, 0),
      t('tiao', 9, 1), t('tiao', 9, 2)
    ];
    const score = calculateTai({
      hand,
      melds,
      winningTile: t('tiao', 9, 2),
      isTsumo: false,
      seatWind: 'south',
      tableWind: 'north'
    });
    expect(score.items).toContainEqual({ name: 'Semi-Clean (Ban Yi Se)', tai: 2 });
    expect(score.items).not.toContainEqual(expect.objectContaining({ name: 'Clean Suit (Qing Yi Se)' }));
    expect(score.items).toContainEqual({ name: 'Pong Angin Duduk', tai: 1 });
    expect(score.items).not.toContainEqual(expect.objectContaining({ name: 'Pong Angin Meja' }));
    expect(score.totalTai).toBe(4); // Base (1) + Semi-Clean (2) + Seat Wind South (1)
  });

  it('awards distinct bonuses when seatWind and tableWind differ', () => {
    const melds: Meld[] = [
      { type: 'pong', tiles: [t('wind', 'south', 0), t('wind', 'south', 1), t('wind', 'south', 2)], sourceSeat: 1 },
      { type: 'pong', tiles: [t('wind', 'east', 0), t('wind', 'east', 1), t('wind', 'east', 2)], sourceSeat: 2 }
    ];
    const hand = [
      t('wan', 1, 0), t('wan', 2, 0), t('wan', 3, 0),
      t('wan', 4, 0), t('wan', 5, 0), t('wan', 6, 0),
      t('wan', 9, 0), t('wan', 9, 1)
    ];
    const score = calculateTai({
      hand,
      melds,
      winningTile: t('wan', 9, 1),
      isTsumo: false,
      seatWind: 'south',
      tableWind: 'east'
    });
    expect(score.items).toContainEqual({ name: 'Pong Angin Duduk', tai: 1 });
    expect(score.items).toContainEqual({ name: 'Pong Angin Meja', tai: 1 });
    expect(score.items).toContainEqual({ name: 'Semi-Clean (Ban Yi Se)', tai: 2 });
    expect(score.totalTai).toBe(5); // Base (1) + Seat (1) + Table (1) + Semi-Clean (2)
  });

  it('awards +1 Tai for each dragon Pong (Green and White)', () => {
    const melds: Meld[] = [
      { type: 'pong', tiles: [t('dragon', 'green', 0), t('dragon', 'green', 1), t('dragon', 'green', 2)], sourceSeat: 1 }
    ];
    const hand = [
      t('tong', 2, 0), t('tong', 3, 0), t('tong', 4, 0),
      t('tong', 6, 0), t('tong', 7, 0), t('tong', 8, 0),
      t('dragon', 'white', 0), t('dragon', 'white', 1), t('dragon', 'white', 2), // Concealed dragon pong
      t('tong', 1, 0), t('tong', 1, 1)
    ];
    const score = calculateTai({
      hand,
      melds,
      winningTile: t('tong', 1, 1),
      isTsumo: true,
      seatWind: 'west',
      tableWind: 'north'
    });
    expect(score.items).toContainEqual({ name: 'Pong Naga Hijau', tai: 1 });
    expect(score.items).toContainEqual({ name: 'Pong Naga Putih', tai: 1 });
    expect(score.items).toContainEqual({ name: 'Tsumo (Ambil Sendiri)', tai: 1 });
    expect(score.items).toContainEqual({ name: 'Semi-Clean (Ban Yi Se)', tai: 2 });
    expect(score.totalTai).toBe(6); // Base(1) + Tsumo(1) + Green(1) + White(1) + Semi-Clean(2)
  });

  it('does not award dragon or wind pong when player only holds a pair', () => {
    const hand = [
      t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0),
      t('tiao', 1, 0), t('tiao', 2, 0), t('tiao', 3, 0),
      t('wan', 1, 0), t('wan', 2, 0), t('wan', 3, 0),
      t('wan', 4, 0), t('wan', 5, 0), t('wan', 6, 0),
      t('dragon', 'red', 0), t('dragon', 'red', 1) // Pair only
    ];
    const score = calculateTai({
      hand,
      melds: [],
      winningTile: t('dragon', 'red', 1),
      isTsumo: false,
      seatWind: 'east',
      tableWind: 'east'
    });
    expect(score.items.map(i => i.name)).not.toContain('Pong Naga Merah');
    expect(score.items.map(i => i.name)).not.toContain('Pong Angin Duduk');
    expect(score.items.map(i => i.name)).not.toContain('Pong Angin Meja');
    expect(score.totalTai).toBe(1); // Only Base Win
  });

  it('calculates All Pong with fully concealed 14-tile hand', () => {
    const hand = [
      t('tong', 2, 0), t('tong', 2, 1), t('tong', 2, 2),
      t('tong', 4, 0), t('tong', 4, 1), t('tong', 4, 2),
      t('tong', 6, 0), t('tong', 6, 1), t('tong', 6, 2),
      t('tong', 8, 0), t('tong', 8, 1), t('tong', 8, 2),
      t('tong', 9, 0), t('tong', 9, 1)
    ];
    const score = calculateTai({
      hand,
      melds: [],
      winningTile: t('tong', 9, 1),
      isTsumo: true,
      seatWind: 'south',
      tableWind: 'west'
    });
    // Base(1) + Tsumo(1) + All Pong(2) + Clean Suit(4) = 8 Tai
    expect(score.items).toContainEqual({ name: 'Dasar Menang', tai: 1 });
    expect(score.items).toContainEqual({ name: 'Tsumo (Ambil Sendiri)', tai: 1 });
    expect(score.items).toContainEqual({ name: 'All Pong (Peng-Peng-Hu)', tai: 2 });
    expect(score.items).toContainEqual({ name: 'Clean Suit (Qing Yi Se)', tai: 4 });
    expect(score.totalTai).toBe(8);
  });

  it('handles winningTile passed separately when hand has 3*M+1 tiles', () => {
    const melds: Meld[] = [
      { type: 'pong', tiles: [t('wind', 'east', 0), t('wind', 'east', 1), t('wind', 'east', 2)], sourceSeat: 1 }
    ];
    // Concealed hand with 10 tiles (needs 11th winning tile to complete 4 sets + 1 pair)
    const hand = [
      t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0),
      t('tong', 4, 0), t('tong', 5, 0), t('tong', 6, 0),
      t('tong', 7, 0), t('tong', 8, 0), t('tong', 9, 0),
      t('tong', 5, 1) // only 1 tile of pair
    ];
    const winningTile = t('tong', 5, 2); // completes the pair
    const score = calculateTai({
      hand,
      melds,
      winningTile,
      isTsumo: false,
      seatWind: 'east',
      tableWind: 'south'
    });
    expect(score.items).toContainEqual({ name: 'Dasar Menang', tai: 1 });
    expect(score.items).toContainEqual({ name: 'Pong Angin Duduk', tai: 1 });
    expect(score.items).toContainEqual({ name: 'Semi-Clean (Ban Yi Se)', tai: 2 });
    expect(score.totalTai).toBe(4);
  });

  it('awards bonuses for Kongs matching winds and dragons', () => {
    const melds: Meld[] = [
      {
        type: 'kong',
        tiles: [t('wind', 'north', 0), t('wind', 'north', 1), t('wind', 'north', 2), t('wind', 'north', 3)],
        sourceSeat: 1
      },
      {
        type: 'kong',
        tiles: [t('dragon', 'red', 0), t('dragon', 'red', 1), t('dragon', 'red', 2), t('dragon', 'red', 3)],
        sourceSeat: 2
      }
    ];
    const hand = [
      t('wan', 1, 0), t('wan', 2, 0), t('wan', 3, 0),
      t('wan', 4, 0), t('wan', 5, 0), t('wan', 6, 0),
      t('wan', 8, 0), t('wan', 8, 1)
    ];
    const score = calculateTai({
      hand,
      melds,
      winningTile: t('wan', 8, 1),
      isTsumo: false,
      seatWind: 'north',
      tableWind: 'north'
    });
    // Base(1) + Seat North Kong(1) + Table North Kong(1) + Red Dragon Kong(1) + Semi-Clean(2) = 6 Tai
    expect(score.totalTai).toBe(6);
    expect(score.items).toContainEqual({ name: 'Pong Angin Duduk', tai: 1 });
    expect(score.items).toContainEqual({ name: 'Pong Angin Meja', tai: 1 });
    expect(score.items).toContainEqual({ name: 'Pong Naga Merah', tai: 1 });
    expect(score.items).toContainEqual({ name: 'Semi-Clean (Ban Yi Se)', tai: 2 });
  });

  it('awards All Pong when all 4 melds are exposed Kong/Pong and hand is only a pair', () => {
    const melds: Meld[] = [
      { type: 'pong', tiles: [t('tong', 1, 0), t('tong', 1, 1), t('tong', 1, 2)], sourceSeat: 1 },
      { type: 'kong', tiles: [t('tong', 2, 0), t('tong', 2, 1), t('tong', 2, 2), t('tong', 2, 3)], sourceSeat: 2 },
      { type: 'pong', tiles: [t('tong', 3, 0), t('tong', 3, 1), t('tong', 3, 2)], sourceSeat: 3 },
      { type: 'kong', tiles: [t('tong', 4, 0), t('tong', 4, 1), t('tong', 4, 2), t('tong', 4, 3)], sourceSeat: 1 }
    ];
    const hand = [t('tong', 9, 0), t('tong', 9, 1)];
    const score = calculateTai({
      hand,
      melds,
      winningTile: t('tong', 9, 1),
      isTsumo: false,
      seatWind: 'south',
      tableWind: 'west'
    });
    // Base(1) + All Pong(2) + Clean Suit(4) = 7 Tai
    expect(score.items).toContainEqual({ name: 'All Pong (Peng-Peng-Hu)', tai: 2 });
    expect(score.items).toContainEqual({ name: 'Clean Suit (Qing Yi Se)', tai: 4 });
    expect(score.totalTai).toBe(7);
  });

  it('does not award All Pong if any exposed meld is a Chow', () => {
    const melds: Meld[] = [
      { type: 'chow', tiles: [t('tong', 1, 0), t('tong', 2, 0), t('tong', 3, 0)], sourceSeat: 1 },
      { type: 'pong', tiles: [t('tong', 5, 0), t('tong', 5, 1), t('tong', 5, 2)], sourceSeat: 2 },
      { type: 'pong', tiles: [t('tong', 6, 0), t('tong', 6, 1), t('tong', 6, 2)], sourceSeat: 3 }
    ];
    const hand = [
      t('tong', 7, 0), t('tong', 7, 1), t('tong', 7, 2), // pong
      t('tong', 9, 0), t('tong', 9, 1) // pair
    ];
    const score = calculateTai({
      hand,
      melds,
      winningTile: t('tong', 9, 1),
      isTsumo: false,
      seatWind: 'south',
      tableWind: 'west'
    });
    expect(score.items.map(i => i.name)).not.toContain('All Pong (Peng-Peng-Hu)');
    expect(score.items).toContainEqual({ name: 'Clean Suit (Qing Yi Se)', tai: 4 });
  });

  it('correctly handles re-export from packages/shared index', async () => {
    const sharedIndex = await import('../src/index');
    expect(typeof sharedIndex.calculateTai).toBe('function');
  });
});
