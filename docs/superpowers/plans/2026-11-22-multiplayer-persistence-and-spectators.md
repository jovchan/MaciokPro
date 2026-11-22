# Multiplayer Persistence, Dynamic Host Migration, and Spectator System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement multiplayer room persistence (host migration and bot replacement), a FIFO spectator queue with round-end bot takeover, a God-Eye spectator UI (mobile vertical: 2-row top/bottom, 1-row rotated left/right), clean room disconnection on leave, and strict 30s turn timers.

**Architecture:**
1. **Types & Public State Decoupling:** Decouple `hostSeat` from `dealerSeat` in `@mahcok/shared`, add spectator and open-hands fields to `PublicTableState`.
2. **Room Disconnection & Timer Fix:** Complete cleanup in `useSocketGame.leaveRoom()` and server `socket.leave(room.id)` so new rooms start completely clean. Enforce 30s timer across server and client.
3. **Host Migration & Bot Replacement:** When host or players leave an active game, convert them to Bots and transfer host role to the next online human (or #1 spectator), keeping the room active until zero humans remain.
4. **Spectator Queue & Takeover:** Allow 5th+ players to join as Spectators with server-side role sanitization providing `openHands`. When a round ends (`ROUND_OVER` $\to$ new round), queued spectators take over bot seats.
5. **Spectator God-Eye UI:** Responsive open-table view in `App.tsx` and `OpponentView.tsx` with mobile 2-row top/bottom and 1-row rotated left/right, constrained strictly within `100dvh` with zero scrollbars.

**Tech Stack:** TypeScript, React 18, Tailwind CSS, Socket.io, Vitest, React Testing Library.

**Spec:** `docs/superpowers/specs/2026-11-22-multiplayer-persistence-and-spectators-design.md`

## Global Constraints
- Zero table scrollbars (`100dvh` layout preserved on all mobile and desktop viewports).
- Mobile responsive layout (compact badges, 2-row hand racks, 5-col discard pool) preserved.
- Anti-cheat security: `openHands` must ONLY be delivered to spectator sockets; active players never receive opponent hidden hands.
- All existing and new unit tests must pass across all test files in the monorepo.
- Clean TypeScript compilation across `@mahcok/shared`, `@mahcok/server`, and `@mahcok/client`.

## Review Focus
1. Creating a new room after leaving an existing table must generate an isolated room instance and never reconnect to the previous game.
2. Turn countdown timer in multiplayer must strictly start at 30 seconds and never show 15 seconds.
3. Active players must never have access to `openHands` in network broadcasts or client state.
4. Departing players in an active match must immediately be converted to bots and continue playing their turn without crashing or stalling the game room.
5. In mobile vertical view, the spectator God-Eye layout (2-row top/bottom, 1-row rotated left/right) must fit within 100dvh without vertical or horizontal scrollbars.

---

### Task 1: Shared Types & Room State Decoupling

**Files:**
- Modify: `packages/shared/src/types.ts`
- Modify: `packages/server/src/room.ts`
- Test: `packages/shared/test/types.test.ts`
- Test: `packages/server/test/room.test.ts`

**Interfaces:**
- Produces:
  - `SpectatorInfo`: `{ id: string; nickname: string; joinedAt: number }`
  - `PublicTableState.hostSeat?: number`
  - `PublicTableState.isSpectator?: boolean`
  - `PublicTableState.spectatorQueuePosition?: number`
  - `PublicTableState.openHands?: Record<number, Tile[]>`
  - Decouples `hostSeat` from `dealerSeat`.

- [ ] **Step 1: Write failing test for new shared types and hostSeat in `packages/shared/test/types.test.ts`**
  Verify `PublicTableState` accepts `hostSeat`, `isSpectator`, `spectatorQueuePosition`, and `openHands`.

- [ ] **Step 2: Update `packages/shared/src/types.ts`**
  Add `SpectatorInfo` and extend `PublicTableState`.

- [ ] **Step 3: Update `packages/server/src/room.ts`**
  Add `public hostSeat: number = 0;` to `GameRoom`, include `hostSeat` in `getSanitizedState()`.

- [ ] **Step 4: Run tests to verify**
  Run: `npm test packages/shared/test/types.test.ts packages/server/test/room.test.ts`
  Expected: PASS

- [ ] **Step 5: Commit**
  ```bash
  git add packages/shared packages/server
  git commit -m "feat: add spectator and decoupled hostSeat types to shared state"
  ```

---

### Task 2: Strict 30s Turn Timer & Room Disconnection Resolution

**Files:**
- Modify: `packages/server/src/room.ts`
- Modify: `packages/server/src/socketHandler.ts`
- Modify: `packages/client/src/hooks/useSocketGame.ts`
- Modify: `packages/client/src/components/TableCenter.tsx`
- Test: `packages/server/test/room.test.ts`
- Test: `packages/server/test/socket.test.ts`
- Test: `packages/client/test/useSocketGame.test.ts`

**Interfaces:**
- `GameRoom.turnSecondsLeft = 30`
- `TableCenterProps.maxTurnSeconds = 30` (fallback `turnSecondsLeft ?? 30`)
- `useSocketGame.leaveRoom()` resets `gameStateRef.current = null`, `setGameState(null)`, `socket.emit('LEAVE_ROOM')`.
- Server `socket.leave(room.id)` forcefully executed.

- [ ] **Step 1: Write failing test in `packages/server/test/socket.test.ts` for room disconnection**
  Verify that when a socket leaves a room, creating a new room assigns a distinct room ID and does not receive state from the old room.

- [ ] **Step 2: Update `useSocketGame.ts` and `socketHandler.ts`**
  - In `useSocketGame.ts`: in `leaveRoom()`, set `gameStateRef.current = null`, `setGameState(null)`, `hasLeftRef.current = true`. In `createRoom()`, pass fresh state and reset `hasLeftRef.current = false`.
  - In `socketHandler.ts`: in `LEAVE_ROOM`, ensure `socket.leave(room.id)` is always called.
  - In `room.ts`: ensure `startTurnTimer()` resets `this.turnSecondsLeft = 30`.
  - In `TableCenter.tsx`: ensure fallback default is `30`.

- [ ] **Step 3: Run tests to verify**
  Run: `npm test packages/server/test/socket.test.ts packages/client/test/useSocketGame.test.ts`
  Expected: PASS

- [ ] **Step 4: Commit**
  ```bash
  git add packages/server packages/client
  git commit -m "fix: enforce 30s turn timer and isolate room state on leave table"
  ```

---

### Task 3: Dynamic Host Migration & Active Game Bot Substitution

**Files:**
- Modify: `packages/server/src/room.ts`
- Modify: `packages/server/src/socketHandler.ts`
- Test: `packages/server/test/room.test.ts`
- Test: `packages/server/test/socket.test.ts`

**Interfaces:**
- `GameRoom.handlePlayerLeave(socketId: string): void`
- `GameRoom.migrateHost(): void`
- In `WAITING_LOBBY`: departing player vacates seat (`null`). Queued spectator fills open seat if present.
- In Active Game (`status !== 'WAITING_LOBBY'`): departing player converts to `Bot (Ex-Player)`, continuing game.
- Host transfers to next online human player (lowest seat). If none, transfers to #1 spectator in queue. Room destroyed only when 0 humans remain.

- [ ] **Step 1: Write failing test in `packages/server/test/room.test.ts` for host migration and bot replacement**
  Verify that when host leaves active game:
  - Host seat converts to `isBot: true`.
  - Next human player becomes `hostId` and `hostSeat`.
  - Room status remains `PLAYING`.

- [ ] **Step 2: Implement migration and bot replacement in `room.ts` and `socketHandler.ts`**
  - Implement `handlePlayerLeave(socketId: string)`.
  - Implement `migrateHost()`.
  - Update `socketHandler.ts` `LEAVE_ROOM` and `disconnect` to use `handlePlayerLeave`.

- [ ] **Step 3: Run tests to verify**
  Run: `npm test packages/server/test/room.test.ts packages/server/test/socket.test.ts`
  Expected: PASS

- [ ] **Step 4: Commit**
  ```bash
  git add packages/server
  git commit -m "feat: implement dynamic host migration and bot takeover on player departure"
  ```

---

### Task 4: Spectator Queueing & Round-End Bot Seat Takeover

**Files:**
- Modify: `packages/server/src/room.ts`
- Modify: `packages/server/src/socketHandler.ts`
- Modify: `packages/client/src/hooks/useSocketGame.ts`
- Test: `packages/server/test/room.test.ts`
- Test: `packages/server/test/socket.test.ts`
- Test: `packages/client/test/useSocketGame.test.ts`

**Interfaces:**
- `GameRoom.spectators: Map<string, SpectatorInfo>`
- `GameRoom.spectatorQueue: string[]`
- `GameRoom.addSpectator(socketId: string, nickname: string): number`
- `GameRoom.getSanitizedState(socketId?: string): PublicTableState`:
  - If spectator: `isSpectator: true`, `spectatorQueuePosition`, `openHands: Record<number, Tile[]>`.
  - If player: no `openHands`.
- In `GameRoom.nextRound()`: promote queued spectators to bot seats (FIFO), reset `winCount = 0`.
- In `ROUND_OVER`: auto-countdown 8s if all seated players are bots, or #1 spectator can trigger `NEXT_ROUND`.

- [ ] **Step 1: Write failing test in `packages/server/test/room.test.ts` for spectator queue and round takeover**
  Verify:
  - 5th player joining becomes spectator with position 1.
  - Spectator state receives `openHands`, active players do not.
  - `nextRound()` promotes spectator to bot seat.

- [ ] **Step 2: Implement spectator logic in `room.ts` and `socketHandler.ts`**
  - Add `spectators` map and `spectatorQueue` list.
  - Add role sanitization in `getSanitizedState(socketId)`.
  - Update `JOIN_ROOM` to add spectators when room is full or in progress.
  - Update `nextRound()` to seat spectators into bot positions.

- [ ] **Step 3: Update `useSocketGame.ts`**
  - Expose `isSpectator`, `spectatorQueuePosition`, `openHands`.

- [ ] **Step 4: Run tests to verify**
  Run: `npm test packages/server/test/ packages/client/test/useSocketGame.test.ts`
  Expected: PASS

- [ ] **Step 5: Commit**
  ```bash
  git add packages/server packages/client
  git commit -m "feat: add spectator queueing, role-based openHands sanitization, and round-end takeover"
  ```

---

### Task 5: Spectator God-Eye UI (Mobile Vertical 2-Row Top/Bottom & 1-Row Rotated Left/Right)

**Files:**
- Modify: `packages/client/src/App.tsx`
- Modify: `packages/client/src/components/OpponentView.tsx`
- Modify: `packages/client/src/components/HandView.tsx`
- Modify: `packages/client/src/index.css`
- Test: `packages/client/test/OpponentView.test.tsx`
- Test: `packages/client/test/App.test.tsx`

**Interfaces:**
- Spectator layout in `App.tsx`:
  - When `isSpectator`:
    - Renders 4 quadrants using `openHands`:
      - Top Player: 2-row open tiles.
      - Bottom Player: 2-row open tiles.
      - Left Player: 1-row open tiles (smaller tiles, rotated 90° clockwise).
      - Right Player: 1-row open tiles (smaller tiles, rotated 90° counter-clockwise).
    - Floating banner at bottom: `👀 Menonton Game (Antrean Masuk: #${queuePosition})`.
    - No discard button, no drag-and-drop discard, read-only view.
    - Zero scrollbars preserved (`100dvh`).

- [ ] **Step 1: Write unit tests in `packages/client/test/App.test.tsx` for Spectator view**
  Verify that when `isSpectator` is true, the spectator status banner renders and all players' open hands are visible.

- [ ] **Step 2: Update `OpponentView.tsx` and `App.tsx`**
  - Support rendering open hands in `OpponentView.tsx` with 2-row layout for top/bottom and rotated 90° for left/right.
  - In `App.tsx`, when `isSpectator`, render open table view with floating queue banner.

- [ ] **Step 3: Update CSS in `index.css`**
  Add styles for spectator banner and rotated tiles in spectator mode, ensuring `100dvh` zero-scrollbar compliance.

- [ ] **Step 4: Run tests to verify**
  Run: `npm test packages/client/test/OpponentView.test.tsx packages/client/test/App.test.tsx`
  Expected: PASS

- [ ] **Step 5: Commit**
  ```bash
  git add packages/client
  git commit -m "feat: implement mobile-responsive God-Eye spectator UI"
  ```

---

### Task 6: Monorepo Integration & Verification

**Files:**
- Verification across full codebase.

- [ ] **Step 1: Run full test suite**
  Run: `npm test`
  Expected: All 21+ test files and all tests PASS.

- [ ] **Step 2: Run full production build**
  Run: `npm run build`
  Expected: Clean compilation across `shared`, `server`, and `client`.

- [ ] **Step 3: Commit and document**
  ```bash
  git add -A
  git commit -m "chore: verify monorepo build and test suite for multiplayer persistence and spectator system"
  ```
