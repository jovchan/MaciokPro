# Live Drag-and-Drop Placeholder, Extended Timers, and Family-Friendly UX Improvements Design

**Date:** 2026-11-22  
**Status:** Approved by User  
**Domain:** Tile Interactions, Real-Time Hand Reordering, Game Timing, Accessibility & Mobile UX

---

## 1. Intent & The Why

Testing with family and older players revealed two critical friction points:
1. **Game Pace:** 30-second turns and 6-second claim windows are too fast and stressful for casual players and elderly family members who need time to inspect tiles, calculate combinations, and decide without anxiety.
2. **Ambiguous Drag Interaction:** Moving tiles lacked visual feedback while dragging. Players couldn't see where a tile would land until released, and the 14th (drawn) tile was locked in a rigid separate slot and could not be inserted into the hand.

This design introduces:
- **Extended Timers & Room Tempo Presets:** Default 60s turn timer and 20s claim window, plus a room setting (Santai 60s/20s vs. Cepat 30s/10s).
- **Interactive Live Drag & Drop with Real-time Placeholder:** Picking up a tile displays a translucent shadow placeholder in the rack; hovering over neighboring tiles causes them to slide dynamically to preview the final layout before drop.
- **14th Tile Unlocked:** The drawn tile is part of the reorderable hand array and can be dragged anywhere among the other 13 tiles.
- **Accessibility & UX Polish (5-Point Suite):**
  1. Room tempo preset selector in Create Room (Santai vs. Cepat).
  2. Same-suit / matching tile visual highlights when a tile is selected.
  3. Animated golden pulse on the newest discarded tile in the center table pool.
  4. Subtle mobile haptic feedback (`navigator.vibrate`) on player turn and claim prompts.
  5. Green glowing hand rack aura when it is the active player's turn.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- Enable live placeholder drag-and-drop where hovered tiles dynamically shift to make room for the incoming tile.
- Allow the 14th tile to be dragged, dropped, and inserted anywhere in the hand rack.
- Increase default turn time to 60s and claim overlay to 20s.
- Provide a Room Tempo option in Create Room: "Santai (60s/20s)" and "Cepat (30s/10s)".
- Highlight identical and same-suit tiles when a tile is selected in the hand.
- Render a pulsing yellow glow effect on the last discard tile in the center table discard pool.
- Trigger soft haptic feedback on mobile devices for turn starts and claim alerts.
- Render a clear turn glow on the player's hand rack when `isPlayerTurn` is active.
- Preserve zero table scrollbars (`100dvh`) across all mobile and desktop viewports.

### Non-Goals
- Complex physics-based card throwing simulations.
- Mandatory haptics on unsupported desktop browsers (graceful no-op fallback).

### Anti-Goals
- Layout jank or layout shift during dragging: tile dimensions must remain fixed so moving placeholders does not cause viewport jumping.

---

## 3. Detailed Architecture & Components

### 3.1 Live Drag-and-Drop with Ghost Placeholder & 14th Tile Freedom
- **Unified 14-Tile Array in `HandView.tsx`:**
  - Remove rigid extraction of `drawnTile` into an unmovable separate container.
  - All concealed tiles (13 or 14) are held in `orderedTiles`. If 14 tiles are present and it's the player's turn, the rightmost tile has a subtle separation gap unless the player moves it elsewhere.
- **Live Reorder State:**
  - `draggedTileId: string | null`
  - `dragOverIndex: number | null`
  - When dragging Tile A over index $K$:
    - The array renders with a **Placeholder Tile** at index $K$ (styled with `opacity: 0.45`, `border: 2px dashed #facc15`, `backgroundColor: rgba(250, 204, 21, 0.15)`).
    - Surrounding tiles smoothly shift position to preview the exact resulting hand.
    - Dropping the tile commits the reordered array to parent state via `onReorderTiles`.
  - Dragging upwards out of the rack over the table center dropzone retains the drag-to-discard functionality.

### 3.2 Extended Timers & Room Tempo Presets
- **Shared Types (`@mahcok/shared`):**
  - Extend room configuration:
    ```ts
    export type RoomTempo = 'casual' | 'fast'; // casual: 60s/20s, fast: 30s/10s
    ```
  - In `PublicTableState`: include `roomTempo?: RoomTempo; maxTurnSeconds?: number; maxClaimSeconds?: number;`
- **Server `GameRoom.ts`:**
  - If `roomTempo === 'casual'` (default): `turnSecondsLeft = 60`, `claimSecondsLeft = 20`.
  - If `roomTempo === 'fast'`: `turnSecondsLeft = 30`, `claimSecondsLeft = 10`.
- **Client `LobbyView.tsx`:**
  - Create Room modal/form offers a toggle button:
    `[ 🐢 Santai (60s) ]  [ ⚡ Cepat (30s) ]`

### 3.3 Visual Helper: Same-Suit & Matching Tile Highlighting
- In `HandView.tsx`:
  - When `selectedTileId` is active, find the selected tile `t`.
  - For each tile in the hand:
    - If `tile.id === selectedTileId`: fully elevated and selected.
    - If `areTilesMatching(tile, t)`: matching highlight (gold badge ring `box-shadow: 0 0 10px rgba(250, 204, 21, 0.8)`).
    - If `tile.suit === t.suit`: subtle same-suit tint (`box-shadow: 0 0 6px rgba(59, 130, 246, 0.5)`).

### 3.4 Last Discard Pulse Animation
- In `TableCenter.tsx`:
  - The last discarded tile item (`tile.id === lastDiscard.id`) is wrapped with `.last-discard-pulse` animation.
  - CSS keyframe: soft yellow glow expanding and fading (`@keyframes discardPulse { 0% { box-shadow: 0 0 0px #facc15; } 50% { box-shadow: 0 0 14px #facc15; } 100% { box-shadow: 0 0 4px #facc15; } }`).

### 3.5 Mobile Haptic Feedback
- Utility `triggerHaptic(type: 'turn' | 'claim' | 'click')`:
  - Safely calls `navigator.vibrate?.([30])` on turn start.
  - Calls `navigator.vibrate?.([50, 30, 50])` when `ClaimOverlay` appears.

### 3.6 Player Turn Glow on Hand Rack
- When `isPlayerTurn === true`:
  - The player's hand rack border has an ambient green breathing glow:
    `box-shadow: 0 0 15px rgba(16, 185, 129, 0.4), inset 0 0 10px rgba(16, 185, 129, 0.15)`.
