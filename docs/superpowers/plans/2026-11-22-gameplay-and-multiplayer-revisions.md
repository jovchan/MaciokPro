# Gameplay and Multiplayer Revisions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement manual Hu claim options on discard (only showing eligible actions + Pass), drag-and-drop tile reordering and drag-to-discard, an auto-sort arrange button with the provided SVG icon, 30-second multiplayer turn timer, host-leave table termination modal, and removal of double-click discard.

**Architecture:**
1. **Manual Hu on Discard:**
   - In `packages/server/src/room.ts` and `packages/client/src/hooks/useLocalGame.ts`, replace instant `endRoundWithWin` on opponent discard with `canHu: true` inside `ClaimOptions` for any human player who can Hu.
   - Bots continue to claim Hu automatically during claim processing.
   - `ClaimOverlay.tsx` displays only buttons matching `canHu`, `canPong`, `canChow`, `canKong` plus `PASS`.
2. **Drag & Drop & Remove Double-Click:**
   - In `HandView.tsx`, remove double-click to discard.
   - Implement HTML5/touch drag-and-drop:
     - Dragging a tile over another tile slot within the hand re-orders `baseTiles`.
     - Dragging a tile upwards out of the hand rack or over the table area triggers `onDiscardTile(tile)`.
3. **Auto-Sort Arrange Button:**
   - In `packages/shared/src/deck.ts`, export `sortTiles(tiles: Tile[]): Tile[]` sorting by standard suit order (`tong` -> `tiao` -> `wan` -> `wind` -> `dragon`) and ascending values.
   - In `HandView.tsx`, place a white arrange button containing the circular swap arrow icon directly to the left of the hand rack.
4. **Multiplayer 30s Timer & Host Leave Termination:**
   - In `packages/server/src/room.ts`, set `turnSecondsLeft = 30` (from 15).
   - In `packages/server/src/socketHandler.ts`, implement `LEAVE_ROOM` listener.
     - If the player is the host (dealer / room creator), emit `HOST_LEFT` to the room and terminate the room.
     - If non-host, remove the player and update state.
   - In `packages/client/src/hooks/useSocketGame.ts` and `App.tsx`, listen for `HOST_LEFT`, display a modal notification informing players that the host has left with an "Exit to Lobby" button.

**Tech Stack:** TypeScript, React 18, Tailwind CSS, Socket.io, Vitest, React Testing Library.

**Spec:** User brainstorming agreement:
- Hu appears as a claim button only when eligible (`[ HU ] [ PASS ]`, etc.), not automatic.
- Drag-and-drop for tile reordering in hand and drag-to-table for discard.
- Auto-sort arrange button with circular arrows SVG icon to the left of hand.
- 30-second turn timer in multiplayer.
- Host leave table terminates session and shows popup with Exit button for other players. Host is not pulled back.
- Remove double-click discard.

## Global Constraints
- Zero table scrollbars (100vh layout preserved).
- Mobile responsive layout (compact badges, 2-row hand rack) preserved.
- All existing and new unit tests must pass across all 21 test files.
- Clean TypeScript compilation across `shared`, `server`, and `client`.

## Review Focus
1. Non-eligible claim actions must never render buttons in `ClaimOverlay.tsx`.
2. Bot Hu decision on discard during claim phase must continue to function automatically.
3. Drag-and-drop must work on both mouse desktop and touch mobile devices without breaking tile selection clicks.
4. Host leave must cleanly clean up room timers and socket rooms on the server, avoiding any state leaks.
5. Auto-sort must preserve tile unique IDs and handle both 13-tile hands and 14-tile hands with drawn tiles.

---

### Task 1: Manual Hu Claim Options on Discard

**Files:**
- Modify: `packages/client/src/hooks/useLocalGame.ts`
- Modify: `packages/server/src/room.ts`
- Modify: `packages/client/src/components/ClaimOverlay.tsx`
- Test: `packages/client/test/ClaimOverlay.test.tsx`
- Test: `packages/client/test/useLocalGame.test.ts`
- Test: `packages/server/test/room.test.ts`

**Interfaces:**
- Produces:
  - `ClaimOptions.canHu?: boolean`
  - When discard enables Hu for a player: enters `CLAIM_PHASE` with `canHu: true` rather than instant win.
  - `ClaimOverlay` renders only the buttons that are `true`, plus `Pass`.

- [ ] **Step 1: Write failing test in `packages/client/test/ClaimOverlay.test.tsx`**
  Verify that when `options = { canHu: true, canPong: false, canChow: false, canKong: false }`, only `HU` and `PASS` buttons are rendered.

- [ ] **Step 2: Update `useLocalGame.ts` and `room.ts`**
  - In `useLocalGame.ts` discard handler: check `canHu`. If human player can Hu, set `canHu: true` in `claimOptions` and enter `CLAIM_PHASE`. Do not call `endRoundWithWin` directly for humans. For bots, allow `processBotClaims` to claim Hu when bots hold winning hands.
  - In `packages/server/src/room.ts`: similar logic for authoritative server room.

- [ ] **Step 3: Run tests to verify**
  Run: `npm test packages/client/test/ClaimOverlay.test.tsx packages/client/test/useLocalGame.test.ts packages/server/test/room.test.ts`
  Expected: PASS

- [ ] **Step 4: Commit**
  ```bash
  git add packages/shared packages/server packages/client
  git commit -m "feat: implement manual Hu claim option on discard instead of auto-win"
  ```

---

### Task 2: Drag-and-Drop Tile Reordering & Drag-to-Discard (and Remove Double-Click Discard)

**Files:**
- Modify: `packages/client/src/components/HandView.tsx`
- Modify: `packages/client/src/App.tsx`
- Test: `packages/client/test/HandView.test.tsx`

**Interfaces:**
- `HandViewProps.onReorderTiles?: (newTiles: Tile[]) => void`
- `HandViewProps.onDiscardTile?: (tile: Tile) => void`
- Removes double-click to discard in `handleTileClick`.

- [ ] **Step 1: Update `HandView.tsx`**
  - Remove double-click discard condition in `handleTileClick`.
  - Add HTML5 draggable attributes to tiles (`draggable={!disabled}`).
  - Add `onDragStart`, `onDragOver`, `onDrop` for reordering hand tiles within and between rows.
  - Add touch drag support or drag-end detection: if tile is dropped/released outside the hand rack or over the table drop zone, trigger `onDiscardTile(tile)`.
  - In `App.tsx`, mark the table center as a drop target that triggers `handleDiscard(draggedTileId)`.

- [ ] **Step 2: Update `packages/client/test/HandView.test.tsx`**
  - Verify double-click does NOT trigger discard.
  - Verify dragging reorders tiles or triggers discard on table drop.

- [ ] **Step 3: Run tests**
  Run: `npm test packages/client/test/HandView.test.tsx`
  Expected: PASS

- [ ] **Step 4: Commit**
  ```bash
  git add packages/client/src/components/HandView.tsx packages/client/src/App.tsx packages/client/test/HandView.test.tsx
  git commit -m "feat: add drag-and-drop tile reordering and discard, remove double-click discard"
  ```

---

### Task 3: Auto-Sort Arrange Button

**Files:**
- Modify: `packages/shared/src/deck.ts`
- Modify: `packages/client/src/components/HandView.tsx`
- Test: `packages/shared/test/deck.test.ts`
- Test: `packages/client/test/HandView.test.tsx`

**Interfaces:**
- `sortTiles(tiles: Tile[]): Tile[]`: Sorts by suit priority (`tong` -> `tiao` -> `wan` -> `wind` -> `dragon`) and ascending `value`.
- `HandViewProps.onArrangeHand?: () => void`

- [ ] **Step 1: Write `sortTiles` in `packages/shared/src/deck.ts` with unit test**
  Add unit tests in `packages/shared/test/deck.test.ts` verifying mixed tiles sort into standard order.

- [ ] **Step 2: Add Arrange button in `HandView.tsx`**
  - Render a small circular swap icon button to the left of the hand rack.
  - Clicking calls `onArrangeHand` or internally sorts `baseTiles`.

- [ ] **Step 3: Run tests**
  Run: `npm test packages/shared/test/deck.test.ts packages/client/test/HandView.test.tsx`
  Expected: PASS

- [ ] **Step 4: Commit**
  ```bash
  git add packages/shared packages/client
  git commit -m "feat: add auto-sort arrange button with circular swap icon"
  ```

---

### Task 4: Multiplayer 30s Turn Timer & Host Leave Session Termination

**Files:**
- Modify: `packages/server/src/room.ts`
- Modify: `packages/server/src/socketHandler.ts`
- Modify: `packages/client/src/hooks/useSocketGame.ts`
- Modify: `packages/client/src/App.tsx`
- Test: `packages/server/test/room.test.ts`
- Test: `packages/server/test/socket.test.ts`

**Interfaces:**
- `room.turnSecondsLeft = 30`
- Socket event: `LEAVE_ROOM`
- Socket event emitted to clients: `HOST_LEFT` or `SESSION_TERMINATED`
- Client modal: displays "Host has left the table" with an Exit button when `hostLeft === true`.

- [ ] **Step 1: Update `packages/server/src/room.ts`**
  Change turn seconds from 15 to 30.

- [ ] **Step 2: Implement `LEAVE_ROOM` in `socketHandler.ts`**
  - Handle `socket.on('LEAVE_ROOM')`.
  - If the socket belongs to the host (dealer / room host):
    - Broadcast `HOST_LEFT` to room.
    - Sockets leave room.
    - Call `room.destroy()` and remove from `rooms`.
  - If the socket belongs to a non-host:
    - Call `room.removePlayer(socket.id)` and broadcast state.

- [ ] **Step 3: Client handling in `useSocketGame.ts` and `App.tsx`**
  - In `useSocketGame.ts`: listen for `HOST_LEFT`, set `hostLeft: true`.
  - In `App.tsx`: when `hostLeft` is true, display a modal dialog: *"Host has left the table. The game session has ended."* with an "Exit to Lobby" button.
  - When host leaves, client clears socket room and does not pull host back to table.

- [ ] **Step 4: Run tests**
  Run: `npm test packages/server/test/ packages/client/test/`
  Expected: PASS

- [ ] **Step 5: Commit**
  ```bash
  git add packages/server packages/client
  git commit -m "feat: increase turn timer to 30s and implement host leave session termination"
  ```

---

### Task 5: Monorepo Integration & Verification

**Files:**
- Verify all packages and end-to-end user flows.

- [ ] **Step 1: Run full test suite**
  Run: `npm test`
  Expected: All 21+ test files and all tests PASS.

- [ ] **Step 2: Run full production build**
  Run: `npm run build`
  Expected: Clean compilation across `shared`, `server`, and `client`.

- [ ] **Step 3: Commit and document**
  ```bash
  git add -A
  git commit -m "chore: verify monorepo build and test suite for gameplay and multiplayer revisions"
  ```
