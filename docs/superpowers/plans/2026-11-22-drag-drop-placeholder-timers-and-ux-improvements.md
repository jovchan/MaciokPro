# Live Drag-and-Drop Placeholder, Extended Timers, and Family-Friendly UX Improvements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement interactive live drag-and-drop with real-time shadow placeholders, full freedom to move the 14th tile anywhere in hand, extended 60s turn / 20s claim timers with room tempo options, tile matching visual highlights, last discard pulse animation, turn rack glow, and mobile haptics.

**Architecture:**
1. **Extended Timers & Room Tempo:** In `@mahcok/shared` and server `room.ts`, support `RoomTempo = 'casual' | 'fast'`. Default to `'casual'` (60s turn, 20s claim). Fast tempo provides (30s turn, 10s claim).
2. **Live Drag Placeholder & 14th Tile Freedom:** In `HandView.tsx`, unify all tiles (13 or 14) in `orderedTiles`. Track `draggedTileId` and `hoverIndex` to render a ghost placeholder tile and shift neighboring tiles dynamically before drop.
3. **Tile Relationship Highlighting & Turn Aura:** When selecting a tile, highlight identical tiles with gold auras and same-suit tiles with blue auras. When `isPlayerTurn` is active, apply a breathing green aura to the hand rack.
4. **Last Discard Pulse & Mobile Haptics:** Animate the last discard in `TableCenter.tsx` with a glowing golden pulse. Add a safe `triggerHaptic` utility for turn and claim alerts.
5. **Lobby Tempo Selector:** In `LobbyView.tsx`, allow host to toggle between Santai (60s) and Cepat (30s) during room creation.

**Tech Stack:** TypeScript, React 18, Tailwind CSS, Socket.io, Vitest, React Testing Library.

**Spec:** `docs/superpowers/specs/2026-11-22-drag-drop-placeholder-timers-and-ux-improvements-design.md`

## Global Constraints
- Zero table scrollbars (`100dvh` layout preserved on all mobile and desktop viewports).
- Mobile responsive layout (compact badges, 2-row hand racks, 5-col discard pool) preserved.
- Touch drag gestures on mobile must distinguish taps from drags with a 10px dead-zone.
- Singleplayer mode (`LocalGameEngine`) and multiplayer mode both benefit from visual helpers and live drag reordering.
- Clean TypeScript compilation across `@mahcok/shared`, `@mahcok/server`, and `@mahcok/client`.
- 100% test pass rate across all monorepo test files.

## Review Focus
1. Live drag-and-drop placeholder must correctly update positions without shifting or wrapping offscreen on mobile viewports.
2. The 14th (drawn) tile must be freely movable to any index (0..13) and can be dropped back into the drawn slot without duplication or loss.
3. Default turn time must be 60s and claim window must be 20s in casual mode across server and client.
4. Discarding tiles (both via Action Bar Discard button and drag-to-table dropzone) must remain completely functional and never trigger duplicate events.
5. Same-suit and matching highlights must activate on tile selection and clear cleanly when selection is deselected.

---

### Task 1: Extended Timers & Room Tempo Presets

**Files:**
- Modify: `packages/shared/src/types.ts`
- Modify: `packages/server/src/room.ts`
- Modify: `packages/client/src/components/TableCenter.tsx`
- Modify: `packages/client/src/components/ClaimOverlay.tsx`
- Test: `packages/shared/test/types.test.ts`
- Test: `packages/server/test/room.test.ts`
- Test: `packages/client/test/TableCenter.test.tsx`
- Test: `packages/client/test/ClaimOverlay.test.tsx`

**Interfaces:**
- `export type RoomTempo = 'casual' | 'fast';`
- `PublicTableState.roomTempo?: RoomTempo;`
- Casual tempo (default): `turnSecondsLeft = 60`, `claimSecondsLeft = 20`.
- Fast tempo: `turnSecondsLeft = 30`, `claimSecondsLeft = 10`.
- `TableCenterProps.maxTurnSeconds` defaults to 60 (or `roomTempo === 'fast' ? 30 : 60`).
- `ClaimOverlayProps.maxSeconds` defaults to 20 (or `roomTempo === 'fast' ? 10 : 20`).

- [ ] **Step 1: Write failing tests in `room.test.ts` and `TableCenter.test.tsx` for 60s/20s timers**
  Verify default room initialization produces 60s turn timer and 20s claim window.

- [ ] **Step 2: Update `types.ts`, `room.ts`, `TableCenter.tsx`, `ClaimOverlay.tsx`**
  - Add `RoomTempo` type in `types.ts`.
  - Update `GameRoom` constructor and timer methods to use 60s/20s default (and 30s/10s for fast).
  - Update `TableCenter.tsx` and `ClaimOverlay.tsx` defaults.

- [ ] **Step 3: Run tests to verify**
  Run: `npm test packages/shared/test/ packages/server/test/ packages/client/test/ClaimOverlay.test.tsx packages/client/test/TableCenter.test.tsx`
  Expected: PASS

- [ ] **Step 4: Commit**
  ```bash
  git add packages/shared packages/server packages/client
  git commit -m "feat: implement 60s turn and 20s claim timers with room tempo presets"
  ```

---

### Task 2: Live Drag-and-Drop Ghost Placeholder & 14th Tile Universal Movement

**Files:**
- Modify: `packages/client/src/components/HandView.tsx`
- Modify: `packages/client/src/App.tsx`
- Modify: `packages/client/src/index.css`
- Test: `packages/client/test/HandView.test.tsx`

**Interfaces:**
- In `HandView.tsx`:
  - Allow all 14 tiles to be reordered in `orderedTiles`.
  - Add `hoverIndex: number | null` state during drag.
  - Render a visual ghost placeholder at `hoverIndex` (`.hand-tile-placeholder`).
  - Shifting tiles: render preview order in real time while dragging.
  - When dropped within the hand rack, commit final order to `onReorderTiles`.
  - Dragging up to table dropzone continues to trigger discard.

- [ ] **Step 1: Write tests in `packages/client/test/HandView.test.tsx` for 14th tile reordering and placeholder**
  Verify 14th tile can be dragged to index 0, and dragging produces placeholder styling.

- [ ] **Step 2: Implement live reorder and placeholder in `HandView.tsx` and `index.css`**
  - Remove separate unmovable `drawnTile` extraction lock.
  - Track `hoverIndex` on `dragOver` and `touchMove`.
  - Display placeholder element with dashed yellow border and translucent background.
  - Update CSS transitions for smooth tile sliding.

- [ ] **Step 3: Run tests to verify**
  Run: `npm test packages/client/test/HandView.test.tsx`
  Expected: PASS

- [ ] **Step 4: Commit**
  ```bash
  git add packages/client/src/components/HandView.tsx packages/client/src/App.tsx packages/client/src/index.css packages/client/test/HandView.test.tsx
  git commit -m "feat: add live drag placeholder preview and universal 14th tile reordering"
  ```

---

### Task 3: Visual Helper (Same-Suit & Matching Tile Highlights) & Turn Rack Glow

**Files:**
- Modify: `packages/client/src/components/HandView.tsx`
- Modify: `packages/client/src/components/TileView.tsx`
- Modify: `packages/client/src/index.css`
- Test: `packages/client/test/HandView.test.tsx`

**Interfaces:**
- `TileViewProps.isMatching?: boolean;` (gold glow `box-shadow: 0 0 10px rgba(250, 204, 21, 0.8)`)
- `TileViewProps.isSameSuit?: boolean;` (subtle blue glow `box-shadow: 0 0 6px rgba(59, 130, 246, 0.5)`)
- When `isPlayerTurn === true`, `.hand-rack-wrapper` gets `.hand-rack-turn-glow` (breathing green glow).

- [ ] **Step 1: Write unit tests in `HandView.test.tsx` for tile relationship highlighting**
  Verify that selecting a 5-Tong highlights identical 5-Tongs as matching and other Tong tiles as same-suit.

- [ ] **Step 2: Update `TileView.tsx`, `HandView.tsx`, `index.css`**
  - Add `isMatching` and `isSameSuit` props to `TileView`.
  - In `HandView.tsx`, compute matching and same-suit flags relative to `selectedTileId`.
  - Add CSS classes `.tile-matching-highlight`, `.tile-suit-highlight`, and `.hand-rack-turn-glow`.

- [ ] **Step 3: Run tests to verify**
  Run: `npm test packages/client/test/HandView.test.tsx packages/client/test/TileView.test.tsx`
  Expected: PASS

- [ ] **Step 4: Commit**
  ```bash
  git add packages/client
  git commit -m "feat: add same-suit and matching tile highlights and player turn rack glow"
  ```

---

### Task 4: Last Discard Pulse Animation & Mobile Haptic Alerts

**Files:**
- Create: `packages/client/src/utils/haptics.ts`
- Modify: `packages/client/src/components/TableCenter.tsx`
- Modify: `packages/client/src/App.tsx`
- Modify: `packages/client/src/index.css`
- Test: `packages/client/test/TableCenter.test.tsx`

**Interfaces:**
- `triggerHaptic(type: 'turn' | 'claim' | 'click'): void`
- `.last-discard-pulse`: animated pulse for the latest tile in `TableCenter.tsx`.
- Turn trigger: when `isPlayerTurn` becomes true, trigger `'turn'` haptic.
- Claim trigger: when `ClaimOverlay` appears, trigger `'claim'` haptic.

- [ ] **Step 1: Write unit test in `TableCenter.test.tsx` verifying pulse class on last discard**
  Verify the last discarded tile element possesses `.last-discard-pulse` class.

- [ ] **Step 2: Create `packages/client/src/utils/haptics.ts` and update `TableCenter.tsx`, `App.tsx`, `index.css`**
  - Add safe `navigator.vibrate` helper with checks for window existence and support.
  - Add `@keyframes discardPulse` animation in `index.css`.
  - Wire haptic triggers in `App.tsx` on turn transition and claim alert.

- [ ] **Step 3: Run tests to verify**
  Run: `npm test packages/client/test/TableCenter.test.tsx packages/client/test/App.test.tsx`
  Expected: PASS

- [ ] **Step 4: Commit**
  ```bash
  git add packages/client
  git commit -m "feat: add last discard pulse animation and mobile haptic alerts"
  ```

---

### Task 5: Lobby Room Tempo Selector UI & Integration

**Files:**
- Modify: `packages/client/src/components/LobbyView.tsx`
- Modify: `packages/client/src/hooks/useSocketGame.ts`
- Modify: `packages/server/src/socketHandler.ts`
- Modify: `packages/client/src/App.tsx`
- Test: `packages/client/test/LobbyView.test.tsx`
- Test: `packages/server/test/socket.test.ts`

**Interfaces:**
- In `LobbyView.tsx`:
  - When creating room, provide a Tempo toggle:
    - `Santai (60s / 20s)` (default, friendly for family/parents)
    - `Cepat (30s / 10s)`
  - Pass `tempo: RoomTempo` to `onCreateRoom(mode, tempo)`.
- In `useSocketGame.createRoom(mode, nickname, tempo)` and server `socketHandler.ts`:
  - Forward `tempo` into `new GameRoom(roomId, mode, tempo)`.

- [ ] **Step 1: Write unit tests in `LobbyView.test.tsx` and `socket.test.ts` for tempo selection**
  Verify selecting "Cepat" passes `tempo: 'fast'` to room creation.

- [ ] **Step 2: Update `LobbyView.tsx`, `useSocketGame.ts`, `socketHandler.ts`, `App.tsx`**
  - Implement tempo selector button group in `LobbyView`.
  - Forward `tempo` through socket creation pipeline.

- [ ] **Step 3: Run tests to verify**
  Run: `npm test packages/client/test/LobbyView.test.tsx packages/server/test/socket.test.ts`
  Expected: PASS

- [ ] **Step 4: Commit**
  ```bash
  git add packages/shared packages/server packages/client
  git commit -m "feat: add room tempo selector in lobby for casual and fast gameplay"
  ```

---

### Task 6: Monorepo Integration & Verification

**Files:**
- Verification across full monorepo.

- [ ] **Step 1: Run full test suite**
  Run: `npm test`
  Expected: All 21+ test files pass.

- [ ] **Step 2: Run full production build**
  Run: `npm run build`
  Expected: Clean compilation across `shared`, `server`, and `client`.

- [ ] **Step 3: Commit and document**
  ```bash
  git add -A
  git commit -m "chore: verify monorepo build and test suite for live drag-and-drop and UX improvements"
  ```
