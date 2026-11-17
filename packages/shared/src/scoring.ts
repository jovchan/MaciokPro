import {
  Tile,
  Meld,
  Dragon,
  Suit,
  TileValue,
  ScoringParams,
  TaiBreakdown,
  TaiItem,
  DRAGONS,
  NUMERIC_SUITS,
} from './types.js';

/**
 * Returns the full concealed hand including winningTile if winningTile was passed separately.
 * A standard concealed hand has 3 * (4 - melds.length) + 2 tiles.
 * If hand has 3 * (4 - melds.length) + 1 tiles, winningTile is appended.
 */
function getFullHand(hand: Tile[], melds: Meld[], winningTile?: Tile): Tile[] {
  const expectedConcealedCount = 3 * (4 - melds.length) + 2;
  if (hand.length === expectedConcealedCount) {
    return hand;
  }
  if (winningTile && hand.length === expectedConcealedCount - 1) {
    return [...hand, winningTile];
  }
  return hand;
}

/**
 * Checks whether the player holds a Pong or Kong of a specific suit and value,
 * either in declared exposed/concealed melds or within the concealed hand.
 */
function hasPongOrKong(
  melds: Meld[],
  fullHand: Tile[],
  suit: Suit,
  value: TileValue
): boolean {
  // Check in melds
  const inMelds = melds.some(
    (m) =>
      (m.type === 'pong' || m.type === 'kong') &&
      m.tiles &&
      m.tiles.length >= 3 &&
      m.tiles[0].suit === suit &&
      m.tiles[0].value === value
  );
  if (inMelds) {
    return true;
  }

  // Check in concealed hand (at least 3 matching tiles)
  const matchingConcealed = fullHand.filter(
    (t) => t.suit === suit && t.value === value
  );
  return matchingConcealed.length >= 3;
}

/**
 * Determines whether all 4 melds in the hand (exposed + concealed) are Pong or Kong.
 * Peng-Peng-Hu (All Pong):
 * 1. Every exposed meld must be 'pong' or 'kong' (no chows).
 * 2. The concealed hand of 3*M + 2 tiles must partition into M triplets and 1 pair.
 * In a standard Mahjong deck, this is true if and only if:
 * - When M === 0: the 2 concealed tiles form a pair.
 * - When M > 0: exactly 1 tile type has count 2 (pair), and exactly M tile types have count 3 (triplets).
 */
function isAllPong(melds: Meld[], fullHand: Tile[]): boolean {
  if (!melds.every((m) => m.type === 'pong' || m.type === 'kong')) {
    return false;
  }

  const M = 4 - melds.length;
  if (M < 0 || M > 4) {
    return false;
  }

  const counts = new Map<string, number>();
  for (const tile of fullHand) {
    const key = `${tile.suit}:${tile.value}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  const values = Array.from(counts.values());

  if (M === 0) {
    return values.length === 1 && values[0] === 2;
  }

  const twos = values.filter((v) => v === 2).length;
  const threes = values.filter((v) => v === 3).length;

  return twos === 1 && threes === M && values.length === M + 1;
}

/**
 * Calculates Indonesian Tai / Fa points and returns the itemized breakdown.
 *
 * Scoring rules:
 * 1. Base Win (Dasar Menang): 1 Tai.
 * 2. Tsumo (Ambil Sendiri): +1 Tai if isTsumo === true.
 * 3. Seat Wind Pong/Kong (Pong Angin Duduk): +1 Tai if player holds Pong/Kong matching their seatWind.
 * 4. Table Wind Pong/Kong (Pong Angin Meja): +1 Tai if player holds Pong/Kong matching the tableWind.
 *    (If seatWind === tableWind, both trigger, each awarding +1 Tai).
 * 5. Dragon Pong/Kong: +1 Tai for each dragon Pong/Kong ('red' -> 'Pong Naga Merah',
 *    'green' -> 'Pong Naga Hijau', 'white' -> 'Pong Naga Putih').
 * 6. All Pong (Peng-Peng-Hu): +2 Tai if all 4 melds in the hand (exposed + concealed) are Pong or Kong.
 * 7. Clean Suit / Full Color (Qing Yi Se): +4 Tai if all tiles across hand and melds
 *    belong to exactly one numeric suit ('tong', 'tiao', or 'wan'), with no honor tiles.
 * 8. Semi-Clean / Half Color (Ban Yi Se): +2 Tai if tiles consist of exactly one numeric suit
 *    plus honor tiles ('wind' or 'dragon').
 *
 * Total Tai is the sum of all applicable items.
 */
export function calculateTai(params: ScoringParams): TaiBreakdown {
  const { hand, melds = [], winningTile, isTsumo, seatWind, tableWind } = params;
  const fullHand = getFullHand(hand, melds, winningTile);
  const items: TaiItem[] = [];

  // 1. Base Win (Dasar Menang): 1 Tai
  items.push({ name: 'Dasar Menang', tai: 1 });

  // 2. Tsumo (Ambil Sendiri): +1 Tai if isTsumo === true
  if (isTsumo) {
    items.push({ name: 'Tsumo (Ambil Sendiri)', tai: 1 });
  }

  // 3. Seat Wind Pong/Kong (Pong Angin Duduk): +1 Tai if holding seatWind Pong/Kong
  if (hasPongOrKong(melds, fullHand, 'wind', seatWind)) {
    items.push({ name: 'Pong Angin Duduk', tai: 1 });
  }

  // 4. Table Wind Pong/Kong (Pong Angin Meja): +1 Tai if holding tableWind Pong/Kong
  // If seatWind === tableWind, both trigger, each awarding +1 Tai.
  if (hasPongOrKong(melds, fullHand, 'wind', tableWind)) {
    items.push({ name: 'Pong Angin Meja', tai: 1 });
  }

  // 5. Dragon Pong/Kong: +1 Tai for each dragon Pong/Kong
  const dragonNames: Record<Dragon, string> = {
    red: 'Pong Naga Merah',
    green: 'Pong Naga Hijau',
    white: 'Pong Naga Putih',
  };

  for (const dragon of DRAGONS) {
    if (hasPongOrKong(melds, fullHand, 'dragon', dragon)) {
      items.push({ name: dragonNames[dragon], tai: 1 });
    }
  }

  // 6. All Pong (Peng-Peng-Hu): +2 Tai if all 4 melds are Pong or Kong
  if (isAllPong(melds, fullHand)) {
    items.push({ name: 'All Pong (Peng-Peng-Hu)', tai: 2 });
  }

  // 7. Clean Suit (Qing Yi Se) / Semi-Clean (Ban Yi Se)
  const allTiles: Tile[] = [
    ...fullHand,
    ...melds.flatMap((m) => m.tiles),
  ];

  const numericSuitsPresent = new Set<Suit>();
  let hasHonors = false;

  for (const tile of allTiles) {
    if (NUMERIC_SUITS.includes(tile.suit)) {
      numericSuitsPresent.add(tile.suit);
    } else if (tile.suit === 'wind' || tile.suit === 'dragon') {
      hasHonors = true;
    }
  }

  if (numericSuitsPresent.size === 1 && !hasHonors) {
    // 7. Clean Suit / Full Color (Qing Yi Se): +4 Tai
    items.push({ name: 'Clean Suit (Qing Yi Se)', tai: 4 });
  } else if (numericSuitsPresent.size === 1 && hasHonors) {
    // 8. Semi-Clean / Half Color (Ban Yi Se): +2 Tai
    items.push({ name: 'Semi-Clean (Ban Yi Se)', tai: 2 });
  }

  const totalTai = items.reduce((sum, item) => sum + item.tai, 0);

  return {
    totalTai,
    items,
  };
}
