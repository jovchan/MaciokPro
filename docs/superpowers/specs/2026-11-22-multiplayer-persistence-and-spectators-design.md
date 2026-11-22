# Multiplayer Persistence, Dynamic Host Migration, and Spectator System Design

**Date:** 2026-11-22  
**Status:** Approved by User  
**Domain:** Multiplayer Game Architecture, WebSockets, Real-time Mahjong Engine

---

## 1. Intent & The Why

In multiplayer Mahjong, games previously terminated abruptly when the host left, ruining the session for everyone. Additionally, there was no way for a 5th+ player to join an ongoing match or watch friends play.

This design introduces:
1. **Persistent Room Lifecycle:** Rooms stay alive even if the host or players leave. The host role migrates dynamically to the next connected human player, and leaving players are replaced by Bots to finish the active round.
2. **Round-End Spectator Takeover:** Players joining an ongoing or full game enter a FIFO Spectator Queue. When the round concludes (`ROUND_OVER` $\to$ new round deal), queued spectators seamlessly take over Bot seats to play in the next round.
3. **Spectator "God-Eye" View:** Spectators observe the match with all players' tiles visible. On mobile vertical view, Top and Bottom players display 2-row hands, while Left and Right display 1-row compact hands rotated 90°.
4. **Reliable Room Disconnection:** Fully severs leaving players/hosts from old room state and Socket.io room subscriptions, resolving the bug where creating a new room pulled the host into the previous game.
5. **Strict 30s Turn Timer:** Enforces a 30-second turn countdown across server, socket state, and client UI.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- Ensure multiplayer turn timer is strictly 30 seconds across server and client.
- Decouple `hostSeat` / room creator authority from `dealerSeat` (which rotates with winds).
- Completely disconnect leaving players/hosts so creating a new room starts a clean session.
- Migrate host role to the lowest-seat online human player when the current host leaves.
- Convert departing player seats to active Bots during an ongoing game so the round continues without interruption.
- In `WAITING_LOBBY`: departing players simply vacate seats (`null`); queued spectators immediately fill vacated lobby seats.
- Queue 5th+ players as Spectators when joining an active or full room.
- Allow queued Spectators to take over bot seats at the end of a round (`ROUND_OVER` $\to$ new round deal).
- Render an open God-Eye table view for Spectators (mobile vertical: 2 rows top/bottom, 1 rotated row left/right; desktop: 4 open quadrants).
- Auto-advance `ROUND_OVER` after an 8-second countdown if all seated players are bots and only spectators remain, or allow the #1 queued spectator to click "Next Round".
- Automatically destroy rooms only when zero human participants (0 active players and 0 spectators) remain.

### Non-Goals
- Mid-turn spectator hijacking: Spectators do not abruptly interrupt an active turn or mid-round hand (agreed Option B for fairness).
- Spectator betting or interaction: Spectators are read-only observers with no gameplay actions.
- Persistent room accounts or database storage: Room state remains in server memory.

### Anti-Goals
- Cheating vulnerability: Active players must **never** receive the hidden hands of opponents in their network payloads. Open hands are only sent to validated spectator sockets.
- Table overflow or scrollbars: The Spectator UI must fit strictly within the 100vh (`100dvh`) boundary on mobile and desktop without scrollbars.

---

## 3. Constraints

- **Zero Table Scrollbars:** Mobile viewports (down to 360px width) must remain within `100dvh` with zero scrollbars.
- **Security / Anti-Cheat:** Server role sanitization must strip opponent concealed tiles for active players and only provide `openHands` to spectators.
- **Backwards Compatibility:** Singleplayer mode (`LocalGameEngine`) remains unaffected.
- **Monorepo Standards:** All packages (`shared`, `server`, `client`) must compile cleanly with 100% test pass rate.

---

## 4. Approaches Considered

### Approach 1 (Selected): Server-Side Role-Based State Sanitization
The server's `GameRoom.getSanitizedState(socketId)` inspects the socket's role:
- **Active Player:** Concealed hands of other players are omitted (`hiddenHandCount` only).
- **Spectator:** Concealed hands of all 4 seats are exposed in an `openHands?: Record<number, Tile[]>` dictionary.
- **Pros:** Maximum security against client-side packet sniffing, clean contract, unified `ROOM_STATE` broadcast.
- **Cons:** Slightly different payloads per socket, handled via per-socket emission.

### Approach 2 (Rejected): Client-Side Hand Revealing
Server broadcasts all tiles openly to all sockets in the room, relying on client UI to hide or reveal.
- **Reason for rejection:** Vulnerable to cheating in multiplayer via browser DevTools inspection.

---

## 5. Detailed Architecture & Mechanics

### 5.1 Multiplayer 30-Second Turn Timer Fix
- In `GameRoom.ts`:
  - `startTurnTimer()` sets `this.turnSecondsLeft = 30;` and broadcasts decrements every 1s.
  - `onTurnTimeout()` automatically forces a discard of the newest/drawn tile if time runs out.
- In `TableCenter.tsx`:
  - Default `maxTurnSeconds = 30`.
  - Fallback logic: `turnSecondsLeft ?? 30` ensures the SVG timer circle and number never display 15s.

### 5.2 Room Disconnection & Stale Reference Resolution
**Root Cause of "Host brought to previous game":**
When the host clicked "Leave Table", the client emitted `LEAVE_ROOM`, but the hook's `gameStateRef` or socket room membership in socket.io was not fully severed before a new `CREATE_ROOM` was requested. Subsequently, calling `startGame()` without an explicit room parameter used the old room ID stored in the ref.

**Fix:**
1. In `useSocketGame.ts`:
   - `leaveRoom()` immediately sets `gameState = null`, resets `gameStateRef.current = null`, emits `LEAVE_ROOM`, and forcefully triggers `socket.leave(roomId)` on the server.
   - `createRoom()` and `joinRoom()` require an explicit fresh room ID and reject any operations if a prior room is still active.
2. In `socketHandler.ts`:
   - `LEAVE_ROOM` ensures `socket.leave(room.id)` is executed immediately.

### 5.3 Decoupled Host Authority & Dynamic Host Migration
- **Decoupled Identity:** `dealerSeat` represents the East wind dealer (which rotates across rounds). Room authority is tracked explicitly via `hostId: string` and `hostSeat: number` in `GameRoom` and broadcasted in `PublicTableState`.
- **In `WAITING_LOBBY`:**
  - When a player leaves, their seat is cleared (`null`).
  - If a 5th player is queued as a spectator, they are immediately promoted into the open seat.
  - If the host leaves, `hostId` migrates to the next online human player. If no humans remain, room is destroyed.
- **In Active Game (`status !== 'WAITING_LOBBY'`):**
  - Departing players (host or non-host) are converted to Bots:
    ```ts
    player.isBot = true;
    player.isConnected = true;
    player.nickname = `Bot (${player.nickname})`;
    ```
  - The game proceeds uninterrupted; the Bot AI immediately takes over the seat's turn logic.
  - If the host left, `hostId` migrates to the lowest-seat online human player. If all seated players are now bots, host authority transfers to the #1 spectator in queue.
  - **Room Cleanup Trigger:** If `room.players.every(p => p === null || p.isBot || !p.isConnected)` AND `room.spectators.size === 0`, call `room.destroy()` and remove from `rooms`.

### 5.4 Spectator Mode & Queue System
1. **Joining as Spectator:**
   - When a user joins via `JOIN_ROOM`:
     - If `room.status === 'WAITING_LOBBY'` and open seats exist: User takes an open seat.
     - If `room.status !== 'WAITING_LOBBY'` (game in progress) OR all seats are filled:
       - User joins `room.spectators: Map<string, SpectatorInfo>`.
       - Appended to `room.spectatorQueue: string[]` (FIFO).
       - Callback returns `{ ok: true, isSpectator: true, queuePosition: room.spectatorQueue.length }`.
2. **Spectator Table State (`PublicTableState`):**
   - `isSpectator?: boolean;`
   - `spectatorQueuePosition?: number;`
   - `openHands?: Record<number, Tile[]>;` (contains concealed hand tiles of all 4 seats).
   - `hostSeat?: number;` (seat index of current host).
3. **Spectator UI Controls:**
   - Read-only: No tile selection, no discard action, no claim buttons.
   - Header shows "Leave Table" button (exits spectator mode and returns to lobby).
   - Bottom area displays status banner: `👀 Menonton (Antrean Masuk: #${queuePosition})`.

### 5.5 Round-End Takeover Transition (Option B)
When a round finishes (`ROUND_OVER`):
1. **Advancement Trigger:**
   - If a seated human host exists, they click "Next Round".
   - If all seated players are bots and only spectators remain, the server initiates an automatic 8-second countdown before auto-advancing, OR the #1 queued spectator can click "Next Round" immediately.
2. **Takeover Execution in `GameRoom.nextRound()`:**
   - Identify bot seats in `room.players`. Prioritize seats of departed players (`Bot (...)`), then filled bots.
   - For each available bot seat, if `spectatorQueue.length > 0`:
     - Pop the next spectator socket ID from `spectatorQueue`.
     - Assign that socket to the seat:
       - `player.id = spectatorSocketId;`
       - `player.nickname = spectatorInfo.nickname;`
       - `player.isBot = false;`
       - `player.isConnected = true;`
       - `player.winCount = 0;` (fresh stats for incoming player).
       - Delete from `room.spectators`.
   - Update `hostSeat` if needed.
   - Deal hands for the new round.
   - Broadcast updated `ROOM_STATE`. Promoted players seamlessly become active participants.

### 5.6 Spectator UI Layout (Mobile Vertical View & Desktop)

#### Spectator Seat Anchoring:
- **4P Mode:** Seat 0 is Bottom, Seat 1 is Right, Seat 2 is Top, Seat 3 is Left.
- **3P Mode:** Seat 0 is Bottom, Seat 1 is Right, Seat 2 is Left (Top is omitted).

#### Mobile Vertical View (`max-width: 640px`):
- **Top Player:** Info banner + **2-row open tiles** (`grid-template-columns: repeat(7, ...)`). Compact melds badge to the right/top.
- **Bottom Player:** Info banner + **2-row open tiles** (`grid-template-columns: repeat(7, ...)`). Compact melds badge to the right/bottom.
- **Left Player:** Info banner + **1-row open tiles** (smaller scale ~20px width, rotated 90° clockwise).
- **Right Player:** Info banner + **1-row open tiles** (smaller scale ~20px width, rotated 90° counter-clockwise).
- **Center Area:** Discard pool (5 columns, enlarged tiles) + 30s Turn timer SVG ring + Wall count.
- **Bottom Floating Banner:**
  ```html
  <div class="spectator-banner">
    <span>👀 Menonton Game</span>
    <span class="badge">Antrean Masuk #{queuePosition}</span>
  </div>
  ```

#### Desktop View (`min-width: 641px`):
- Traditional 4-side Mahjong table with open tiles on all sides.

---

## 6. Types & Interfaces

### `@mahcok/shared`
```ts
export interface SpectatorInfo {
  id: string; // socket.id
  nickname: string;
  joinedAt: number;
}

export interface PublicTableState {
  roomId: string;
  status: GameStatus;
  mode: GameMode;
  hostSeat?: number; // Decoupled host indicator
  dealerSeat: number; // Mahjong dealer/East wind
  currentTurnSeat: number;
  tableWind: Wind;
  wallCount: number;
  turnSecondsLeft?: number;
  claimSecondsLeft?: number;
  lastDiscard?: Tile | null;
  lastDiscardSeat?: number | null;
  discards?: Record<number, Tile[]>;

  // For active player:
  mySeat?: number;
  myHand?: Tile[];
  myMelds?: Meld[];
  opponents: PublicOpponentState[];

  // For spectator:
  isSpectator?: boolean;
  spectatorQueuePosition?: number;
  openHands?: Record<number, Tile[]>; // seat -> concealed hand tiles
}
```

---

## 7. What's Left to the Builder

- Visual styling of the spectator queue banner (e.g. glassmorphism badge with subtle pulse).
- Exact sound trigger when spectator is promoted to active player.
- Test suites for socket lifecycle: migration, spectator queue ordering, and round-end takeover.
