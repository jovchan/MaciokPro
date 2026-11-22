# Mobile Compact Meld Badges with Tap-to-Preview Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement sleek, space-saving compact meld badges with micro-tile icons and tap-to-preview popovers for opponent melds on mobile vertical view (<= 640px), preventing table center overflow while keeping full meld details accessible.

**Architecture:** 
In `OpponentView.tsx`, render two responsive meld presentations:
1. Desktop/landscape (> 640px): Standard full-tile melds (`.desktop-melds`).
2. Mobile vertical (<= 640px): Compact micro-tile badges (`.mobile-compact-melds`). Each badge displays one micro-tile (the starting tile for CHOW, or the single representative tile for PONG/KONG) alongside the meld type label.
Tapping any badge triggers a floating popover overlay (`.meld-preview-popover`) revealing the full set of 3 or 4 tiles, with auto-close on outside click or after 3 seconds.

**Tech Stack:** React 18, TypeScript, Tailwind CSS / Vanilla CSS in `index.css`, Vitest, React Testing Library.

**Spec:** User brainstorming agreement:
- Mobile vertical view only (`@media (max-width: 640px)`).
- Badge format:
  - PONG: `[ micro-tile ] PONG`
  - CHOW: `[ micro-tile starting tile ] CHOW` (e.g. for 1-2-3 Wan, micro-tile is 1 Wan)
  - KONG: `[ micro-tile ] KONG`
- Tap-to-preview popover revealing full 3 or 4 tiles on tap.

## Global Constraints
- Desktop layout (> 640px) must retain full standard melds without alteration.
- Player hand (bottom) must remain untouched (large 2-row tiles).
- Zero scrollbars on game table (100vh layout preserved).
- All 155 unit tests must continue to pass.

## Review Focus
1. Chow starting tile resolution: numeric values must be sorted so the lowest starting tile is always picked even if tiles are in arbitrary order in the meld array.
2. Popover dismissal on outside click and close button tap.
3. Auto-dismiss timer cleanup when component unmounts or active meld changes.
4. Mobile vs Desktop CSS visibility toggling (`.desktop-melds` vs `.mobile-compact-melds`).
5. Touch/tap event propagation: clicking a meld badge must not trigger parent table clicks.

---

### Task 1: Compact Meld & Popover Preview in OpponentView

**Files:**
- Modify: `packages/client/src/components/OpponentView.tsx`

**Interfaces:**
- Produces:
  - Helper `getMeldRepresentativeTile(meld: Meld): Tile`: For Chow, sorts tiles by numeric `value` ascending and returns the first tile (`tiles[0]`). For Pong/Kong, returns `tiles[0]`.
  - State `previewMeld: Meld | null` inside `OpponentView`.
  - Floating popover element when `previewMeld !== null` displaying `previewMeld.type`, all `previewMeld.tiles`, and close button (✕).

- [ ] **Step 1: Write helper and state in `packages/client/src/components/OpponentView.tsx`**
  - Add `getMeldRepresentativeTile(meld: Meld): Tile`:
    ```ts
    export function getMeldRepresentativeTile(meld: Meld): Tile {
      if (meld.type === 'chow' && meld.tiles.length > 0) {
        return [...meld.tiles].sort((a, b) => Number(a.value) - Number(b.value))[0];
      }
      return meld.tiles[0];
    }
    ```
  - Add state `previewMeld: Meld | null` and timer ref to auto-close after 3000ms.
  - In JSX, render `.desktop-melds` with existing full-tile layout, and `.mobile-compact-melds` with clickable micro-tile badge buttons.
  - Render `.meld-preview-popover` when `previewMeld` is set.

- [ ] **Step 2: Verify TypeScript compilation**
  Run: `npm run build -w packages/client`
  Expected: PASS with 0 errors.

- [ ] **Step 3: Commit**
  ```bash
  git add packages/client/src/components/OpponentView.tsx
  git commit -m "feat: add compact meld badges and tap-to-preview popover in OpponentView"
  ```

---

### Task 2: Responsive Styles in index.css

**Files:**
- Modify: `packages/client/src/index.css`

**Interfaces:**
- Consumes: `.desktop-melds`, `.mobile-compact-melds`, `.compact-meld-badge`, `.meld-preview-popover`.

- [ ] **Step 1: Add CSS rules for desktop and mobile visibility**
  - Desktop defaults:
    - `.mobile-compact-melds`: `display: none;`
    - `.desktop-melds`: `display: flex;`
  - Mobile portrait (`@media (max-width: 640px)`):
    - `.desktop-melds`: `display: none !important;`
    - `.mobile-compact-melds`: `display: flex !important; flex-direction: column; gap: 4px;`
    - `.compact-meld-badge`: pill button with micro-tile icon (`16px x 22px`), uppercase meld label, subtle border, hover/active glow.
    - `.meld-preview-popover`: floating modal with backdrop filter, z-index 70, gold border, and full-size tiles.

- [ ] **Step 2: Verify CSS build and tests**
  Run: `npm test`
  Expected: PASS

- [ ] **Step 3: Commit**
  ```bash
  git add packages/client/src/index.css
  git commit -m "style: add responsive CSS for mobile compact meld badges and preview popover"
  ```

---

### Task 3: Unit Tests for Compact Melds & Tap-to-Preview

**Files:**
- Modify: `packages/client/test/OpponentView.test.tsx`

- [ ] **Step 1: Add unit tests for compact melds and popover preview**
  - Test 1: `getMeldRepresentativeTile` correctly picks the lowest tile for Chow (e.g. Wan 1 from [Wan 3, Wan 1, Wan 2]).
  - Test 2: Renders compact meld badge with role `button` and aria-label.
  - Test 3: Tapping a compact meld badge opens the preview popover containing all tiles of that meld.
  - Test 4: Clicking the close button dismisses the popover.

- [ ] **Step 2: Run test suite**
  Run: `npm test`
  Expected: All 21 test files and all tests pass.

- [ ] **Step 3: Full Monorepo Build Verification**
  Run: `npm run build`
  Expected: Clean compilation across `shared`, `server`, and `client`.

- [ ] **Step 4: Commit**
  ```bash
  git add packages/client/test/OpponentView.test.tsx
  git commit -m "test: add unit tests for compact meld badges and tap-to-preview popover"
  ```
