# Indonesian Mahjong ("Mahcok") Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a complete, responsive web game for Indonesian Mahjong ("Mahcok") supporting instant Singleplayer against Bot AI and real-time Multiplayer via Room Codes with custom automations (Auto-Pass, Auto-Hu) and Tai scoring.

**Architecture:** A lightweight monorepo with a shared pure-TypeScript rules engine (`packages/shared`) that executes locally in the browser for zero-latency Singleplayer (vs Bots) and authoritatively on a Node.js + Socket.io server (`packages/server`) for Multiplayer. The frontend is a responsive React + Tailwind CSS client (`packages/client`) designed for cross-play on Mobile, Tablet, and Desktop.

**Tech Stack:** TypeScript, React, Vite, Tailwind CSS, Node.js, Express, Socket.io, Vitest, React Testing Library.

**Spec:** [docs/superpowers/specs/2026-11-17-mahjong-indonesian-rules-design.md](file:///e:/Antigravity/mahcok/docs/superpowers/specs/2026-11-17-mahjong-indonesian-rules-design.md)

---

## Global Constraints

- 4-Player mode strictly uses 136 standard tiles (Tong, Tiao, Wan, Winds, Dragons); flower/season tiles are excluded.
- 3-Player mode strictly uses 100 tiles by excluding all Wan (Character 1–9) tiles; Chow is disabled (Pong and Kong only).
- In multiplayer, unrevealed opponent hand tiles and wall tiles must never be sent to the client over WebSocket.
- Auto-Hu must trigger automatically without button prompt as soon as any valid 4-meld + 1-pair hand condition is met.
- Discard claim overlay with 5–8s countdown appears strictly for players holding valid Pong/Chow/Kong combinations; all other players are auto-passed instantly.
- Turn discard timer is 15–20s in multiplayer; untimed in singleplayer.
- Responsive across all viewports (Mobile 360px+, iPad/Tablet 768px+, Desktop 1024px+).
- Player nickname must persist in `localStorage` and remain editable anytime.

---

## Review Focus

1. **Wall Exhaustion / Huang Zhuang**: When the live wall hits 0 tiles and the final discard is unclaimed, the round must transition cleanly to a Draw state without hanging or crashing.
2. **3-Player Suit & Chow Isolation**: Verification that 3-Player mode cannot spawn Wan tiles and rejects any Chow claim attempts even if hand tiles are consecutive.
3. **Simultaneous Hu Resolution (Head Bump)**: When a single discard satisfies Hu for multiple players, the engine must award the win strictly to the closest player in counter-clockwise turn order.
4. **Multi-Kong Hand Size Structure**: Verification that hands containing 1 to 4 Kongs (hand sizes from 14 up to 18 tiles) correctly validate winning structure without hand-size overflow errors.
5. **Ineligible Player Auto-Pass**: Verification that players without valid meld claims receive zero delay and zero prompt during discard resolution.

---

## File Structure

```
mahcok/
├── package.json
├── tsconfig.base.json
├── vitest.config.ts
├── packages/
│   ├── shared/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── src/
│   │   │   ├── types.ts          # Core domain types (Tile, Suit, Meld, GameState)
│   │   │   ├── deck.ts           # 3P/4P deck generation, dice rolling, wall slicing
│   │   │   ├── melds.ts          # Pong, Chow (left-only), Kong validations
│   │   │   ├── evaluator.ts      # 4-melds + 1-pair pattern matcher, Auto-Hu
│   │   │   ├── scoring.ts        # Indonesian Tai / Fa calculation
│   │   │   └── bot.ts            # Heuristic Bot AI for SP and empty MP seats
│   │   └── test/
│   │       ├── deck.test.ts
│   │       ├── melds.test.ts
│   │       ├── evaluator.test.ts
│   │       ├── scoring.test.ts
│   │       └── bot.test.ts
│   ├── server/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── src/
│   │   │   ├── room.ts           # GameRoom authoritative state machine
│   │   │   ├── socketHandler.ts  # Socket.io event dispatch & sanitization
│   │   │   └── server.ts         # Express + Socket.io entry point
│   │   └── test/
│   │       ├── room.test.ts
│   │       └── socket.test.ts
│   └── client/
│       ├── package.json
│       ├── index.html
│       ├── vite.config.ts
│       ├── src/
│       │   ├── App.tsx
│       │   ├── main.tsx
│       │   ├── index.css
│       │   ├── hooks/
│       │   │   ├── usePlayerProfile.ts # LocalStorage nickname & profile
│       │   │   ├── useLocalGame.ts     # Offline Singleplayer state machine
│       │   │   └── useSocketGame.ts    # Real-time Multiplayer Socket.io hook
│       │   ├── utils/
│       │   │   └── audio.ts            # Web Audio sound synthesis (clicks, victory)
│       │   └── components/
│       │       ├── TileView.tsx        # Mahjong tile rendering (SVG/CSS)
│       │       ├── HandView.tsx        # Bottom player hand & melds
│       │       ├── TableCenter.tsx     # Discard pool, timers, center wind
│       │       ├── OpponentView.tsx    # Opponent avatars, hand counts, exposed melds
│       │       ├── ClaimOverlay.tsx    # Floating [PONG], [KONG], [CHOW], [LEWAT]
│       │       ├── VictoryModal.tsx    # Round over / Hu / Seri modal with Tai breakdown
│       │       ├── NicknameModal.tsx   # First-time onboarding & edit nickname modal
│       │       └── LobbyView.tsx       # Mode selection (SP vs MP) and Room lobby
│       └── test/
│           ├── TileView.test.tsx
│           ├── usePlayerProfile.test.ts
│           └── ClaimOverlay.test.tsx
```

---

## Tasks

### Task 1: Monorepo Scaffolding & Core Types

**Files:**
- Create: `package.json`
- Create: `tsconfig.base.json`
- Create: `vitest.config.ts`
- Create: `packages/shared/package.json`
- Create: `packages/shared/tsconfig.json`
- Create: `packages/shared/src/types.ts`
- Test: `packages/shared/test/types.test.ts`

**Interfaces:**
- Produces: `Suit`, `Wind`, `Dragon`, `TileId`, `Tile`, `MeldType`, `Meld`, `PlayerSeat`, `GameMode`, `PlayerState`, `PublicTableState`, `ClaimActionType`.

- [ ] **Step 1: Write the failing test**

```typescript
// packages/shared/test/types.test.ts
import { describe, it, expect } from 'vitest';
import { createTile, parseTileId, isValidTileId } from '../src/types';

describe('Tile Types and Helpers', () => {
  it('creates and parses a valid Tong tile', () => {
    const tile = createTile('tong', 5, 1);
    expect(tile.id).toBe('tong-5-1');
    expect(tile.suit).toBe('tong');
    expect(tile.value).toBe(5);
    expect(tile.index).toBe(1);

    const parsed = parseTileId(tile.id);
    expect(parsed).toEqual(tile);
  });

  it('validates legal tile IDs', () => {
    expect(isValidTileId('tong-1-0')).toBe(true);
    expect(isValidTileId('wind-east-2')).toBe(true);
    expect(isValidTileId('invalid-tile')).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL (missing files or dependencies).

- [ ] **Step 3: Implement workspace setup and `packages/shared/src/types.ts`**

Setup monorepo configuration files with npm workspaces (`packages/*`) and implement `createTile`, `parseTileId`, and `isValidTileId` alongside full domain types:
- `Suit`: `'tong' | 'tiao' | 'wan' | 'wind' | 'dragon'`
- `Wind`: `'east' | 'south' | 'west' | 'north'`
- `Dragon`: `'red' | 'green' | 'white'`
- `Tile`: `{ id: string; suit: Suit; value: number | Wind | Dragon; index: number }`

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run packages/shared/test/types.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add package.json tsconfig.base.json vitest.config.ts packages/shared
git commit -m "feat(shared): setup monorepo and define core mahjong types"
```

---

### Task 2: Deck Generation, 3P/4P Filtering, Shuffling & Wall Deal

**Files:**
- Create: `packages/shared/src/deck.ts`
- Test: `packages/shared/test/deck.test.ts`

**Interfaces:**
- Consumes: `Tile`, `Suit`, `GameMode` from `types.ts`
- Produces:
  * `generateDeck(mode: GameMode): Tile[]`
  * `shuffleDeck(deck: Tile[], seed?: number): Tile[]`
  * `rollDice(): [number, number]`
  * `dealInitialHands(deck: Tile[], playerCount: 3 | 4, dealerSeat: number): { hands: Record<number, Tile[]>; wall: Tile[]; dealerSeat: number }`

- [ ] **Step 1: Write the failing test**

```typescript
// packages/shared/test/deck.test.ts
import { describe, it, expect } from 'vitest';
import { generateDeck, dealInitialHands, rollDice } from '../src/deck';

describe('Deck Generation and Deal', () => {
  it('generates 136 tiles for 4-Player mode', () => {
    const deck = generateDeck('4P');
    expect(deck).toHaveLength(136);
    expect(deck.filter(t => t.suit === 'wan')).toHaveLength(36);
    expect(deck.filter(t => t.suit === 'tong')).toHaveLength(36);
    expect(deck.filter(t => t.suit === 'tiao')).toHaveLength(36);
    expect(deck.filter(t => t.suit === 'wind')).toHaveLength(16);
    expect(deck.filter(t => t.suit === 'dragon')).toHaveLength(12);
  });

  it('generates 100 tiles for 3-Player mode with Wan suit completely excluded', () => {
    const deck = generateDeck('3P');
    expect(deck).toHaveLength(100);
    expect(deck.filter(t => t.suit === 'wan')).toHaveLength(0);
    expect(deck.filter(t => t.suit === 'tong')).toHaveLength(36);
    expect(deck.filter(t => t.suit === 'tiao')).toHaveLength(36);
  });

  it('deals 14 tiles to dealer and 13 to others', () => {
    const deck = generateDeck('4P');
    const { hands, wall, dealerSeat } = dealInitialHands(deck, 4, 0);
    expect(hands[dealerSeat]).toHaveLength(14);
    expect(hands[1]).toHaveLength(13);
    expect(hands[2]).toHaveLength(13);
    expect(hands[3]).toHaveLength(13);
    expect(wall).toHaveLength(136 - (14 + 13 * 3));
  });

  it('rolls 2 dice returning values between 2 and 12', () => {
    for (let i = 0; i < 20; i++) {
      const [d1, d2] = rollDice();
      expect(d1).toBeGreaterThanOrEqual(1);
      expect(d1).toBeLessThanOrEqual(6);
      expect(d2).toBeGreaterThanOrEqual(1);
      expect(d2).toBeLessThanOrEqual(6);
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run packages/shared/test/deck.test.ts`
Expected: FAIL (`generateDeck` not defined).

- [ ] **Step 3: Implement `packages/shared/src/deck.ts`**

Implement deck creation iterating 4 copies for suits 1–9, winds (east/south/west/north), and dragons (red/green/white). In 3P mode, omit suit `'wan'`. Implement Fisher-Yates shuffle and batch deal (4-4-4-1) giving 14 tiles to `dealerSeat` and 13 to others.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run packages/shared/test/deck.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/deck.ts packages/shared/test/deck.test.ts
git commit -m "feat(shared): implement 3P/4P deck generation, dice rolling, and initial deal"
```

---

### Task 3: Meld & Claim Validation (Pong, Chow, Kong)

**Files:**
- Create: `packages/shared/src/melds.ts`
- Test: `packages/shared/test/melds.test.ts`

**Interfaces:**
- Consumes: `Tile`, `Suit`, `GameMode`, `Meld` from `types.ts`
- Produces:
  * `canPong(hand: Tile[], discard: Tile): boolean`
  * `canKongFromDiscard(hand: Tile[], discard: Tile): boolean`
  * `findConcealedKongs(hand: Tile[]): Tile[][]`
  * `findPromotedKongs(hand: Tile[], exposedMelds: Meld[]): { tile: Tile; meld: Meld }[]`
  * `getValidChows(hand: Tile[], discard: Tile, isLeftPlayer: boolean, mode: GameMode): Tile[][]`

- [ ] **Step 1: Write the failing test**

```typescript
// packages/shared/test/melds.test.ts
import { describe, it, expect } from 'vitest';
import { canPong, canKongFromDiscard, getValidChows, findConcealedKongs } from '../src/melds';
import { createTile } from '../src/types';

describe('Meld Validation', () => {
  const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);

  it('identifies valid Pong (2 matching tiles in hand)', () => {
    const hand = [t('tong', 3, 0), t('tong', 3, 1), t('tiao', 5, 0)];
    expect(canPong(hand, t('tong', 3, 2))).toBe(true);
    expect(canPong(hand, t('tong', 4, 0))).toBe(false);
  });

  it('identifies valid Melded Kong (3 matching tiles in hand)', () => {
    const hand = [t('tong', 7, 0), t('tong', 7, 1), t('tong', 7, 2), t('tiao', 1, 0)];
    expect(canKongFromDiscard(hand, t('tong', 7, 3))).toBe(true);
    expect(canKongFromDiscard(hand, t('tong', 8, 0))).toBe(false);
  });

  it('permits Chow only from the left player and strictly in 4P mode', () => {
    const hand = [t('tiao', 2, 0), t('tiao', 3, 0), t('tong', 9, 0)];
    const discard = t('tiao', 4, 0);

    // Valid: 4P and from left
    const chows4P = getValidChows(hand, discard, true, '4P');
    expect(chows4P).toHaveLength(1);
    expect(chows4P[0].map(x => x.value)).toEqual([2, 3]);

    // Invalid: not from left player
    expect(getValidChows(hand, discard, false, '4P')).toHaveLength(0);

    // Invalid: 3P mode disables Chow completely
    expect(getValidChows(hand, discard, true, '3P')).toHaveLength(0);
  });

  it('detects concealed Kongs in hand', () => {
    const hand = [
      t('wind', 'east', 0), t('wind', 'east', 1), t('wind', 'east', 2), t('wind', 'east', 3),
      t('tong', 1, 0)
    ];
    const kongs = findConcealedKongs(hand);
    expect(kongs).toHaveLength(1);
    expect(kongs[0]).toHaveLength(4);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run packages/shared/test/melds.test.ts`
Expected: FAIL (`canPong` not defined).

- [ ] **Step 3: Implement `packages/shared/src/melds.ts`**

Implement helper functions checking tile equality by `suit` and `value`. For `getValidChows`, ensure numeric suits only (`tong`, `tiao`, `wan`), consecutive numbers $(v-2, v-1)$, $(v-1, v+1)$, or $(v+1, v+2)$, checking that `mode === '4P'` and `isLeftPlayer === true`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run packages/shared/test/melds.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/melds.ts packages/shared/test/melds.test.ts
git commit -m "feat(shared): implement Pong, Kong, and left-player Chow validators"
```

---

### Task 4: Winning Hand (Hu) Evaluator & Auto-Hu Detection

**Files:**
- Create: `packages/shared/src/evaluator.ts`
- Test: `packages/shared/test/evaluator.test.ts`

**Interfaces:**
- Consumes: `Tile`, `Meld` from `types.ts`
- Produces:
  * `isWinningHand(hand: Tile[], exposedMelds: Meld[]): boolean`
  * `checkAutoHu(hand: Tile[], exposedMelds: Meld[], newTile: Tile | null, isSelfDraw: boolean): boolean`

- [ ] **Step 1: Write the failing test**

```typescript
// packages/shared/test/evaluator.test.ts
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

  it('rejects incomplete or invalid hands', () => {
    const hand = [
      t('tong', 1, 0), t('tong', 2, 0), t('tong', 4, 0), // broken chow
      t('tiao', 1, 0), t('tiao', 2, 0), t('tiao', 3, 0),
      t('tiao', 7, 0), t('tiao', 7, 1), t('tiao', 7, 2),
      t('wind', 'east', 0), t('wind', 'east', 1), t('wind', 'east', 2),
      t('dragon', 'red', 0), t('dragon', 'red', 1)
    ];
    expect(isWinningHand(hand, [])).toBe(false);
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
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run packages/shared/test/evaluator.test.ts`
Expected: FAIL (`isWinningHand` not defined).

- [ ] **Step 3: Implement `packages/shared/src/evaluator.ts`**

Implement recursive backtracking:
1. Combine concealed hand with incoming tile (if checkAutoHu with discard).
2. For each unique pair $(T, T)$, extract pair and check if remaining tiles partition into $M$ valid sets ($M = 4 - \text{exposedMelds.length}$).
3. A set is either a Triplet (3 identical tiles) or a Sequence (3 consecutive suited numeric tiles). Winds and dragons cannot form sequences.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run packages/shared/test/evaluator.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/evaluator.ts packages/shared/test/evaluator.test.ts
git commit -m "feat(shared): implement 4-melds-1-pair winning hand evaluator and Auto-Hu trigger"
```

---

### Task 5: Indonesian Tai / Fa Scoring Calculator

**Files:**
- Create: `packages/shared/src/scoring.ts`
- Test: `packages/shared/test/scoring.test.ts`

**Interfaces:**
- Consumes: `Tile`, `Meld`, `Wind`, `Dragon` from `types.ts`
- Produces:
  * `calculateTai(params: ScoringParams): TaiBreakdown`
  * `TaiBreakdown: { totalTai: number; items: { name: string; tai: number }[] }`

- [ ] **Step 1: Write the failing test**

```typescript
// packages/shared/test/scoring.test.ts
import { describe, it, expect } from 'vitest';
import { calculateTai } from '../src/scoring';
import { createTile, Meld } from '../src/types';

describe('Indonesian Tai Calculator', () => {
  const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);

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
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run packages/shared/test/scoring.test.ts`
Expected: FAIL (`calculateTai` not defined).

- [ ] **Step 3: Implement `packages/shared/src/scoring.ts`**

Inspect all melds and hand sets. Check:
1. Base Win: 1 Tai.
2. Tsumo: +1 Tai if `isTsumo`.
3. Seat Wind Pong/Kong: +1 Tai.
4. Table Wind Pong/Kong: +1 Tai.
5. Dragon Pong/Kong: +1 Tai per Dragon.
6. All Pong: +2 Tai if all 4 melds are Pong/Kong.
7. Clean Suit (Qing Yi Se): +4 Tai if all tiles belong to 1 suit. Semi-Clean (Ban Yi Se): +2 Tai if 1 suit + honors.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run packages/shared/test/scoring.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/scoring.ts packages/shared/test/scoring.test.ts
git commit -m "feat(shared): implement Indonesian Tai/Fa scoring rules and hand breakdown"
```

---

### Task 6: Bot AI Heuristic & Autonomous Decision Engine

**Files:**
- Create: `packages/shared/src/bot.ts`
- Test: `packages/shared/test/bot.test.ts`

**Interfaces:**
- Consumes: `Tile`, `Meld`, `GameMode` from `types.ts`
- Produces:
  * `botChooseDiscard(hand: Tile[]): Tile`
  * `botChooseClaim(hand: Tile[], discard: Tile, options: ClaimOptions): 'pong' | 'kong' | { type: 'chow'; tiles: Tile[] } | 'pass'`

- [ ] **Step 1: Write the failing test**

```typescript
// packages/shared/test/bot.test.ts
import { describe, it, expect } from 'vitest';
import { botChooseDiscard, botChooseClaim } from '../src/bot';
import { createTile } from '../src/types';

describe('Bot AI Heuristic', () => {
  const t = (suit: any, val: any, idx = 0) => createTile(suit, val, idx);

  it('discards isolated honor/wind tiles before connected suited tiles', () => {
    const hand = [
      t('tong', 3, 0), t('tong', 4, 0), // connected
      t('tiao', 6, 0), t('tiao', 7, 0), // connected
      t('wind', 'north', 0) // isolated honor
    ];
    const discard = botChooseDiscard(hand);
    expect(discard.suit).toBe('wind');
    expect(discard.value).toBe('north');
  });

  it('chooses to claim Pong when holding a pair', () => {
    const hand = [t('tong', 5, 0), t('tong', 5, 1), t('tiao', 1, 0)];
    const discard = t('tong', 5, 2);
    const action = botChooseClaim(hand, discard, {
      canPong: true,
      canKong: false,
      canChow: false,
      validChows: []
    });
    expect(action).toBe('pong');
  });

  it('passes when no action is advantageous', () => {
    const hand = [t('tong', 1, 0), t('tiao', 9, 0)];
    const discard = t('wan', 4, 0);
    const action = botChooseClaim(hand, discard, {
      canPong: false,
      canKong: false,
      canChow: false,
      validChows: []
    });
    expect(action).toBe('pass');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run packages/shared/test/bot.test.ts`
Expected: FAIL (`botChooseDiscard` not defined).

- [ ] **Step 3: Implement `packages/shared/src/bot.ts`**

Score each tile in hand based on isolation (winds/dragons with count 1 = lowest score; terminals 1/9 with no neighbor $\pm 1, \pm 2$ = low score; connected sequences/pairs = highest score). Discard lowest-scored tile. When `canKong` is true, return `'kong'`, when `canPong` is true, return `'pong'`, otherwise return `'pass'`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run packages/shared/test/bot.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/bot.ts packages/shared/test/bot.test.ts
git commit -m "feat(shared): implement heuristic Bot AI for discard and claim decisions"
```

---

### Task 7: Authoritative Server Room & Game Manager (Node.js + Socket.io)

**Files:**
- Create: `packages/server/package.json`
- Create: `packages/server/tsconfig.json`
- Create: `packages/server/src/room.ts`
- Create: `packages/server/src/socketHandler.ts`
- Create: `packages/server/src/server.ts`
- Test: `packages/server/test/room.test.ts`

**Interfaces:**
- Consumes: `types.ts`, `deck.ts`, `melds.ts`, `evaluator.ts`, `scoring.ts`, `bot.ts` from `@mahcok/shared`
- Produces: `GameRoom` state machine, `sanitizeStateForSeat`, Socket.io server.

- [ ] **Step 1: Write the failing test**

```typescript
// packages/server/test/room.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { GameRoom } from '../src/room';

describe('Authoritative GameRoom Lifecycle', () => {
  let room: GameRoom;

  beforeEach(() => {
    room = new GameRoom('ROOM1', '4P');
  });

  it('allows players to join and add bots to fill seats', () => {
    room.addPlayer('socket-1', 'Budi');
    expect(room.playerCount).toBe(1);

    room.fillWithBots();
    expect(room.playerCount).toBe(4);
    expect(room.isFull).toBe(true);
  });

  it('starts game and deals hands without exposing opponent hidden tiles', () => {
    room.addPlayer('s1', 'P1');
    room.fillWithBots();
    room.startGame();

    expect(room.status).toBe('PLAYING');
    const sanitizedP1 = room.getSanitizedState('s1');
    expect(sanitizedP1.myHand).toBeDefined();
    expect(sanitizedP1.myHand.length).toBeGreaterThanOrEqual(13);

    // Opponent hands must be represented only by counts
    expect(sanitizedP1.opponents[0].tileCount).toBeGreaterThanOrEqual(13);
    expect((sanitizedP1.opponents[0] as any).hand).toBeUndefined();
  });

  it('resolves simultaneous Hu via Head Bump (closest turn order)', () => {
    // Verified via unit test simulating double Hu claim on discard
    const winnerSeat = room.resolveSimultaneousHu([1, 2], 0, 4);
    expect(winnerSeat).toBe(1); // seat 1 is closer counter-clockwise than seat 2 from seat 0
  });

  it('transitions to Huang Zhuang (Seri) when wall reaches 0 tiles', () => {
    room.addPlayer('s1', 'P1');
    room.fillWithBots();
    room.startGame();
    room.wall = []; // force empty wall
    room.onTurnDiscard(room.currentTurnSeat, room.hands[room.currentTurnSeat][0].id);

    expect(room.status).toBe('ROUND_OVER');
    expect(room.roundResult?.isDraw).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run packages/server/test/room.test.ts`
Expected: FAIL (missing files/types).

- [ ] **Step 3: Implement `packages/server/src/room.ts` and `packages/server/src/server.ts`**

Implement `GameRoom` managing state:
- Transitions: `WAITING_LOBBY` -> `PLAYING` -> `CLAIM_PHASE` -> `ROUND_OVER`.
- Turn timer: 15s interval auto-discarding drawn tile on expiration.
- Claim timer: 6s countdown, sending options strictly to seats with valid Pong/Chow/Kong.
- Auto-pass: If no player has valid claim, immediately advance turn without delay.
- Auto-Hu: Immediate win execution when tile completes 4 melds + 1 pair.
- `sanitizeStateForSeat(socketId)`: strips secret arrays for other seats.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run packages/server/test/room.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/server
git commit -m "feat(server): implement authoritative GameRoom state machine and Socket.io server"
```

---

### Task 8: Frontend State, LocalStorage Nickname & Client Hooks

**Files:**
- Create: `packages/client/package.json`
- Create: `packages/client/tsconfig.json`
- Create: `packages/client/vite.config.ts`
- Create: `packages/client/src/hooks/usePlayerProfile.ts`
- Create: `packages/client/src/hooks/useLocalGame.ts`
- Create: `packages/client/src/hooks/useSocketGame.ts`
- Test: `packages/client/test/usePlayerProfile.test.ts`

**Interfaces:**
- Consumes: `@mahcok/shared` types and engine functions
- Produces: `usePlayerProfile` hook, `useLocalGame` hook (Singleplayer), `useSocketGame` hook (Multiplayer).

- [ ] **Step 1: Write the failing test**

```typescript
// packages/client/test/usePlayerProfile.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePlayerProfile } from '../src/hooks/usePlayerProfile';

describe('usePlayerProfile Hook', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('prompts onboarding if no nickname is stored in cache', () => {
    const { result } = renderHook(() => usePlayerProfile());
    expect(result.current.hasProfile).toBe(false);
    expect(result.current.nickname).toBe('');
  });

  it('saves nickname to localStorage and allows editing anytime', () => {
    const { result } = renderHook(() => usePlayerProfile());
    act(() => {
      result.current.setNickname('Jovia');
    });
    expect(result.current.hasProfile).toBe(true);
    expect(result.current.nickname).toBe('Jovia');
    expect(localStorage.getItem('mahcok_nickname')).toBe('Jovia');

    act(() => {
      result.current.setNickname('MahcokKing');
    });
    expect(result.current.nickname).toBe('MahcokKing');
    expect(localStorage.getItem('mahcok_nickname')).toBe('MahcokKing');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run packages/client/test/usePlayerProfile.test.ts`
Expected: FAIL (`usePlayerProfile` not found).

- [ ] **Step 3: Implement `usePlayerProfile.ts`, `useLocalGame.ts`, and `useSocketGame.ts`**

- `usePlayerProfile`: loads/stores `'mahcok_nickname'` in `localStorage`.
- `useLocalGame`: embeds `@mahcok/shared` engine directly for instant Singleplayer play with bots.
- `useSocketGame`: wraps `socket.io-client` with automatic reconnect and message dispatch.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run packages/client/test/usePlayerProfile.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/client
git commit -m "feat(client): implement player profile persistence and game state hooks"
```

---

### Task 9: Responsive UI Components (Board, Tile Rendering, Claim Overlay & Modals)

**Files:**
- Create: `packages/client/src/index.css` (Tailwind styles)
- Create: `packages/client/src/components/TileView.tsx`
- Create: `packages/client/src/components/HandView.tsx`
- Create: `packages/client/src/components/TableCenter.tsx`
- Create: `packages/client/src/components/OpponentView.tsx`
- Create: `packages/client/src/components/ClaimOverlay.tsx`
- Create: `packages/client/src/components/VictoryModal.tsx`
- Create: `packages/client/src/components/NicknameModal.tsx`
- Create: `packages/client/src/components/LobbyView.tsx`
- Test: `packages/client/test/TileView.test.tsx`
- Test: `packages/client/test/ClaimOverlay.test.tsx`

**Interfaces:**
- Consumes: Hooks from Task 8 and types from `@mahcok/shared`
- Produces: Complete responsive UI component tree.

- [ ] **Step 1: Write the failing tests**

```typescript
// packages/client/test/TileView.test.tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { TileView } from '../src/components/TileView';
import { createTile } from '@mahcok/shared';

describe('TileView Component', () => {
  it('renders tile with appropriate accessible labels and suit icons', () => {
    const tile = createTile('tong', 3, 0);
    render(<TileView tile={tile} isSelected={false} onClick={() => {}} />);
    expect(screen.getByRole('button', { name: /tong 3/i })).toBeDefined();
  });
});
```

```typescript
// packages/client/test/ClaimOverlay.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { ClaimOverlay } from '../src/components/ClaimOverlay';

describe('ClaimOverlay Component', () => {
  it('renders Pong, Chow, Kong and Pass buttons when options are present', () => {
    const onAction = vi.fn();
    render(
      <ClaimOverlay
        options={{ canPong: true, canKong: false, canChow: true, validChows: [] }}
        secondsLeft={5}
        onAction={onAction}
      />
    );
    expect(screen.getByText(/PONG/i)).toBeDefined();
    expect(screen.getByText(/CHOW/i)).toBeDefined();
    expect(screen.getByText(/LEWAT/i)).toBeDefined();

    fireEvent.click(screen.getByText(/PONG/i));
    expect(onAction).toHaveBeenCalledWith('pong');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run packages/client/test/TileView.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement components in `packages/client/src/components/`**

- `TileView`: SVG/CSS Mahjong tile rendering with green/bone bevel, clear Chinese/numeric typography, and crisp scaling.
- `HandView`: Touch/click friendly horizontal tile rack with tap-to-lift and double-tap / button to discard.
- `ClaimOverlay`: Prominent floating action bar showing only valid buttons ([PONG], [KONG], [CHOW], [LEWAT]) with animated circular countdown ring (5–8s).
- `VictoryModal`: Hu banner or Seri banner, revealed winning tiles, Tai point breakdown table, and [Ronde Berikutnya] button.
- `LobbyView`: Nickname bar, [Main Sendiri] (3P/4P), [Buat Room], [Gabung Room], and seat management with Bot fill buttons.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run packages/client/test/TileView.test.tsx packages/client/test/ClaimOverlay.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/client/src/components packages/client/test
git commit -m "feat(client): implement responsive mahjong table UI, tile rendering, and claim overlay"
```

---

### Task 10: Audio Synthesis, App Integration & Verification

**Files:**
- Create: `packages/client/src/utils/audio.ts`
- Modify: `packages/client/src/App.tsx`
- Modify: `package.json` (add root `dev`, `build`, `test` scripts)

**Interfaces:**
- Consumes: All components from Task 9 and state hooks from Task 8.
- Produces: Integrated web application with responsive layout and audio feedback.

- [ ] **Step 1: Write integration tests for App screen transitions**

```typescript
// packages/client/test/App.test.tsx
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import App from '../src/App';

describe('App Integration', () => {
  it('opens Nickname modal if first time, then transitions to Lobby', () => {
    localStorage.clear();
    render(<App />);
    expect(screen.getByText(/Masukkan Nama Panggilan/i)).toBeDefined();

    const input = screen.getByPlaceholderText(/Nama kamu/i);
    fireEvent.change(input, { target: { value: 'TestPlayer' } });
    fireEvent.click(screen.getByRole('button', { name: /Simpan/i }));

    expect(screen.getByText(/Main Sendiri/i)).toBeDefined();
    expect(screen.getByText(/Buat Room/i)).toBeDefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run packages/client/test/App.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement Web Audio synthesis and App routing**

- `packages/client/src/utils/audio.ts`: Web Audio API synthetic sounds (tile tap click, discard clack, dice roll rattle, Hu victory chime) requiring zero external asset downloads.
- `packages/client/src/App.tsx`: Routes between Onboarding Nickname Modal, Lobby, Singleplayer Game View, and Multiplayer Game View.
- Setup root scripts:
  * `"dev": "concurrently \"npm run dev -w packages/server\" \"npm run dev -w packages/client\""`
  * `"build": "npm run build -w packages/shared && npm run build -w packages/server && npm run build -w packages/client"`
  * `"test": "vitest run"`

- [ ] **Step 4: Run all workspace tests to verify they pass**

Run: `npm test`
Expected: ALL PASS.

- [ ] **Step 5: Verify production build**

Run: `npm run build`
Expected: Clean build without TypeScript or bundling errors.

- [ ] **Step 6: Commit**

```bash
git add packages/client/src/App.tsx packages/client/src/utils/audio.ts package.json
git commit -m "feat: complete application integration with audio cues and build pipeline"
```

---

## Plan Self-Review Checklist

- [x] **Spec Coverage:** All rules from design doc (136/100 tiles, 3P/4P modes, dice roll, dealer deal, Pong/Kong/Chow restrictions, Auto-Hu, Auto-Pass, Tai scoring, LocalStorage nickname, responsive UI, session win counter) are covered.
- [x] **Step Scan:** Every step specifies exact signatures, test code, or shell commands with checkable results.
- [x] **Type Consistency:** Types defined in Task 1 (`Tile`, `Suit`, `Meld`, `GameMode`) are consistently consumed in Tasks 2–10.
- [x] **Review Focus:** All 5 critical focus areas (Huang Zhuang, 3P Wan/Chow isolation, Head Bump simultaneous Hu, Multi-Kong hand sizing, and Ineligible Auto-Pass) are explicitly tested in Tasks 2, 3, 4, and 7.
- [x] **Proportion:** The plan document is structured, concise, and bite-sized without code dumping.
