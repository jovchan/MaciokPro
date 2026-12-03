# Falling Ginkgo Biloba Leaves Background Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add pure-CSS falling golden Ginkgo biloba leaves (`GinkgoLeavesBackground`) behind all UI objects across Lobby, `/admin`, and the In-Game Mahjong table with adaptive intensity (lively in Lobby/Admin, ultra-subtle in-game).

**Architecture:** Build a deterministic, pure-SVG React component (`GinkgoLeavesBackground`) driven by GPU-composited CSS `@keyframes` (`translate3d` + `rotate`) with zero JS animation loops. Mount it as the first DOM child of `<main>` (`variant="lobby"`) for Lobby/Admin and as the first DOM child of `.mahjong-table` (`variant="table"`) in-game with `z-index: 0` while giving foreground content wrappers `position: relative` and `z-index: auto` so every tile, card, button, and popup paints strictly above the leaves without trapping `position: fixed` modals behind `<header>`.

**Tech Stack:** React 18, TypeScript, CSS3 Animations (`@keyframes`, `prefers-reduced-motion`), Vitest + React Testing Library (`jsdom`).

**Spec:** `docs/superpowers/specs/2026-12-03-ginkgo-leaves-background-design.md`

## Global Constraints

- **Adaptive intensity (Option A):** Lobby & `/admin` render 14 leaves on desktop / 8 on mobile with opacity `0.25–0.45`; In-Game table renders 7 leaves on desktop / 5 on mobile with opacity `0.10–0.18`.
- **Strict behind-all-objects layering:** Leaves sit on top of `#0b1d14` / green table felt (`z-index: 0`) and strictly behind every tile, opponent panel, discard pool, hand rack, card, button, modal, popup, and `<header>`.
- **Zero modal/popup trapping:** Foreground wrappers use `position: relative` with `z-index: auto` (no numeric `z-index` or `isolation: isolate` on `<main>` or `.mahjong-table`).
- **Zero interaction or layout interference:** `pointer-events: none`, `aria-hidden="true"`, `overflow: hidden`, `100dvh` zero-scrollbar preserved on Desktop and Mobile Vertical (`max-width: 640px`).
- **Visual & accessibility rules:** Custom vector SVG Ginkgo biloba fan leaf (no emojis), warm parlor gold palette (`#eab308`, `#d97706`, `#f59e0b`), deterministic coordinates/timings (no `Math.random()`), and `@media (prefers-reduced-motion: reduce)` hides the animation.
- **Git hygiene:** Stage only task-specific files; never run `git add -A`.

## Review Focus

1. **Modal/popup z-index trapping:** Adding numeric `z-index` or `isolation: isolate` to `<main>`, `.mahjong-table`, or table row wrappers would trap `VictoryModal`, `ClaimOverlay`, or `OpponentView` popups behind `<header>` (`z-index: 40`). Pinned in Task 2 integration tests by verifying foreground wrappers have `position: relative` without numeric `z-index` and `.ginkgo-backdrop` is the first child (`z-index: 0`).
2. **Opaque `/admin` background hiding leaves:** `AdminDashboard` currently sets inline `backgroundColor: '#0b1d14'` on both login and authenticated `<section>`, which would cover `<main>`'s lobby backdrop. Pinned in Task 2 tests asserting `AdminDashboard` uses transparent background + `position: relative`.
3. **Click/drag interception or scrollbar overflow:** Missing `pointer-events: none` or `overflow: hidden` on `.ginkgo-backdrop` would block Mahjong tile selection/drag-and-drop or break `100dvh`. Pinned in Task 1 unit tests asserting `pointerEvents === 'none'`, `overflow === 'hidden'`, `position === 'absolute'`, `aria-hidden="true"`.
4. **Opacity drift, emoji regression, or non-deterministic renders:** Opacities outside spec bounds harm in-game readability; `Math.random()` breaks render stability; emojis violate parlor design. Pinned in Task 1 tests validating deterministic leaf config bounds, SVG path geometry, and zero emoji text.
5. **Duplicate backdrops across view transitions:** Leaving `variant="lobby"` mounted while in-game doubles GPU layers. Pinned in Task 2 tests verifying only `variant="lobby"` mounts in Lobby/Admin and only `variant="table"` mounts in-game.

---

### Task 1: `GinkgoLeavesBackground` Component & GPU CSS Animations

**Files:**
- Create: `packages/client/src/components/GinkgoLeavesBackground.tsx`
- Modify: `packages/client/src/index.css:1050-1058` (append ginkgo animation & responsive/reduced-motion rules)
- Test: `packages/client/test/GinkgoLeavesBackground.test.tsx`

**Interfaces:**
- Consumes: React, `packages/client/src/index.css` animation classes
- Produces:
  - `export type GinkgoVariant = 'lobby' | 'table';`
  - `export interface GinkgoLeafConfig { id: string; leftPct: number; sizePx: number; fallDurationSec: number; fallDelaySec: number; swayDurationSec: number; swayDistancePx: number; opacity: number; color: '#eab308' | '#d97706' | '#f59e0b'; initialRotateDeg: number; desktopOnly: boolean; }`
  - `export const LOBBY_GINKGO_LEAVES: readonly GinkgoLeafConfig[]`
  - `export const TABLE_GINKGO_LEAVES: readonly GinkgoLeafConfig[]`
  - `export const GinkgoLeavesBackground: React.FC<{ variant: GinkgoVariant; className?: string }>`

- [ ] **Step 1: Write the failing unit tests in `packages/client/test/GinkgoLeavesBackground.test.tsx`**

```tsx
// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import {
  GinkgoLeavesBackground,
  LOBBY_GINKGO_LEAVES,
  TABLE_GINKGO_LEAVES,
} from '../src/components/GinkgoLeavesBackground';

describe('GinkgoLeavesBackground', () => {
  it('renders lobby variant with 14 deterministic SVG leaves (8 mobile-visible), strict opacity 0.25-0.45, and non-interactive behind-objects container', () => {
    const { container, rerender } = render(<GinkgoLeavesBackground variant="lobby" />);
    const backdrop = container.querySelector('[data-testid="ginkgo-backdrop"]') as HTMLElement;
    expect(backdrop).toBeTruthy();
    expect(backdrop.getAttribute('aria-hidden')).toBe('true');
    expect(backdrop.className).toContain('ginkgo-backdrop');
    expect(backdrop.className).toContain('ginkgo-backdrop-lobby');
    expect(backdrop.style.position).toBe('absolute');
    expect(backdrop.style.pointerEvents).toBe('none');
    expect(backdrop.style.overflow).toBe('hidden');
    expect(backdrop.style.zIndex).toBe('0');

    const leaves = backdrop.querySelectorAll('[data-testid="ginkgo-leaf"]');
    expect(leaves.length).toBe(14);
    expect(LOBBY_GINKGO_LEAVES.filter((l) => !l.desktopOnly).length).toBe(8);
    expect(backdrop.querySelectorAll('.ginkgo-leaf-desktop-only').length).toBe(6);

    for (const leaf of LOBBY_GINKGO_LEAVES) {
      expect(leaf.opacity).toBeGreaterThanOrEqual(0.25);
      expect(leaf.opacity).toBeLessThanOrEqual(0.45);
      expect(['#eab308', '#d97706', '#f59e0b']).toContain(leaf.color);
      expect(leaf.fallDelaySec).toBeLessThan(0);
    }

    // Custom vector SVG (fan leaf path + veins), zero emojis or text nodes
    const svgs = backdrop.querySelectorAll('svg');
    expect(svgs.length).toBe(14);
    expect(backdrop.textContent?.trim()).toBe('');

    // Deterministic across re-renders
    const firstSnapshot = backdrop.innerHTML;
    rerender(<GinkgoLeavesBackground variant="lobby" />);
    expect(backdrop.innerHTML).toBe(firstSnapshot);
  });

  it('renders table variant with 7 ultra-subtle leaves (5 mobile-visible) and strict opacity 0.10-0.18', () => {
    const { container } = render(<GinkgoLeavesBackground variant="table" />);
    const backdrop = container.querySelector('[data-testid="ginkgo-backdrop"]') as HTMLElement;
    expect(backdrop.className).toContain('ginkgo-backdrop-table');

    const leaves = backdrop.querySelectorAll('[data-testid="ginkgo-leaf"]');
    expect(leaves.length).toBe(7);
    expect(TABLE_GINKGO_LEAVES.filter((l) => !l.desktopOnly).length).toBe(5);
    expect(backdrop.querySelectorAll('.ginkgo-leaf-desktop-only').length).toBe(2);

    for (const leaf of TABLE_GINKGO_LEAVES) {
      expect(leaf.opacity).toBeGreaterThanOrEqual(0.10);
      expect(leaf.opacity).toBeLessThanOrEqual(0.18);
      expect(['#eab308', '#d97706', '#f59e0b']).toContain(leaf.color);
      expect(leaf.fallDelaySec).toBeLessThan(0);
    }
  });

  it('defines GPU CSS keyframes, mobile reduction, and prefers-reduced-motion rules in index.css', () => {
    const css = fs.readFileSync(path.resolve(__dirname, '../src/index.css'), 'utf8');
    expect(css).toContain('@keyframes ginkgo-fall');
    expect(css).toContain('@keyframes ginkgo-sway');
    expect(css).toContain('translate3d(');
    expect(css).toContain('.ginkgo-leaf-desktop-only');
    expect(css).toMatch(/@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run packages/client/test/GinkgoLeavesBackground.test.tsx`
Expected: FAIL because `packages/client/src/components/GinkgoLeavesBackground.tsx` does not exist yet.

- [ ] **Step 3: Create `packages/client/src/components/GinkgoLeavesBackground.tsx` and add CSS animations in `packages/client/src/index.css`**

In `packages/client/src/components/GinkgoLeavesBackground.tsx`:
- Export `GinkgoVariant`, `GinkgoLeafConfig`, `LOBBY_GINKGO_LEAVES` (14 deterministic entries, 6 with `desktopOnly: true`, spread evenly across `leftPct: 4..94`, `sizePx: 20..36`, `fallDurationSec: 15..26`, negative `fallDelaySec: -2..-22` so leaves start mid-flight immediately, `swayDurationSec: 4.5..7.5`, `swayDistancePx: 18..42`, `opacity: 0.26..0.44`, colors cycling `#eab308`, `#d97706`, `#f59e0b`), and `TABLE_GINKGO_LEAVES` (7 deterministic entries, 2 with `desktopOnly: true`, `sizePx: 18..28`, `fallDurationSec: 20..30`, negative `fallDelaySec: -3..-24`, `opacity: 0.11..0.17`).
- Render a custom fan-shaped **Ginkgo biloba** SVG (`viewBox="0 0 40 40"`) with authentic central cleft, delicate stem, and subtle radiating vein `<path>` strokes (`strokeOpacity="0.35"`), zero text/emojis.
- Outer wrapper: `data-testid="ginkgo-backdrop"`, `aria-hidden="true"`, `className={`ginkgo-backdrop ginkgo-backdrop-${variant} ${className}`.trim()}`, inline styles `{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 0 }`.
- Each leaf track (`data-testid="ginkgo-leaf"`, class `ginkgo-leaf-track` plus `ginkgo-leaf-desktop-only` when `leaf.desktopOnly`) handles vertical fall via CSS custom properties (`--ginkgo-fall-duration`, `--ginkgo-fall-delay`) and `left: ${leaf.leftPct}%`, wrapping `.ginkgo-leaf-sway` which handles horizontal sway + rotation (`--ginkgo-sway-duration`, `--ginkgo-sway-distance`, `--ginkgo-rotate-start`) and `opacity: leaf.opacity`.

In `packages/client/src/index.css`:
- Append `.ginkgo-backdrop`, `.ginkgo-leaf-track`, `.ginkgo-leaf-sway`, `@keyframes ginkgo-fall` (from `translate3d(0, -12vh, 0)` to `translate3d(0, 112vh, 0)`), `@keyframes ginkgo-sway` (gentle alternating `translate3d` + `rotate`), `@media (max-width: 640px) { .ginkgo-leaf-desktop-only { display: none; } }`, and `@media (prefers-reduced-motion: reduce) { .ginkgo-backdrop { display: none; } }`.

- [ ] **Step 4: Run unit test to verify it passes**

Run: `npx vitest run packages/client/test/GinkgoLeavesBackground.test.tsx`
Expected: PASS (3/3 tests passing).

- [ ] **Step 5: Commit Task 1**

```powershell
git add packages/client/src/components/GinkgoLeavesBackground.tsx packages/client/src/index.css packages/client/test/GinkgoLeavesBackground.test.tsx
git commit -m "feat: add falling Ginkgo biloba leaves background component and CSS animations"
```

---

### Task 2: Mount Behind-All-Objects Layering in `App.tsx`, `LobbyView.tsx`, and `AdminDashboard.tsx`

**Files:**
- Modify: `packages/client/src/App.tsx:1481-1484,1861-2150`
- Modify: `packages/client/src/components/LobbyView.tsx:103-122`
- Modify: `packages/client/src/components/AdminDashboard.tsx:223-234,386-398`
- Test: `packages/client/test/GinkgoLeavesBackground.test.tsx` (append integration tests)

**Interfaces:**
- Consumes: `GinkgoLeavesBackground` from `packages/client/src/components/GinkgoLeavesBackground.tsx`
- Produces:
  - `<main>` mounts `<GinkgoLeavesBackground variant="lobby" />` as first child when `activeView === 'lobby' || activeView === 'admin'`.
  - `.mahjong-table` mounts `<GinkgoLeavesBackground variant="table" />` as first child when `isInGame && currentGameState`.
  - Foreground wrappers (`LobbyView` `.lobby-container`, `AdminDashboard` `<section>`, and `.mahjong-table` top/middle/bottom layout rows) sit at `position: relative` with `z-index: auto` (no numeric `z-index`), painting strictly above `.ginkgo-backdrop` without trapping `position: fixed` overlays/modals.

- [ ] **Step 1: Append failing integration tests to `packages/client/test/GinkgoLeavesBackground.test.tsx`**

Add tests that verify:
1. `LobbyView` root container has `position: 'relative'` and does not set a numeric `zIndex` (so it paints above `<main>`'s `z-index: 0` backdrop without trapping modals).
2. `AdminDashboard` (both unauthenticated login view and authenticated table view) renders its `<section>` with `backgroundColor: 'transparent'`, `position: 'relative'`, and no numeric `zIndex`.
3. `App` in initial lobby view mounts `<main>` with `position: 'relative'` and exactly one `[data-testid="ginkgo-backdrop"]` (`ginkgo-backdrop-lobby`) as `<main>`'s first child (`main.firstElementChild === backdrop`), appearing in DOM order before `.lobby-container`.
4. `App` after starting singleplayer mounts exactly one `[data-testid="ginkgo-backdrop"]` (`ginkgo-backdrop-table`) as `.mahjong-table`'s first child (`table.firstElementChild === backdrop`), does NOT mount `ginkgo-backdrop-lobby`, and its top/middle/bottom table rows follow the backdrop in DOM order with `position: 'relative'` and empty `zIndex` (`''`, i.e., `auto`).

- [ ] **Step 2: Run test to verify the new integration tests fail**

Run: `npx vitest run packages/client/test/GinkgoLeavesBackground.test.tsx`
Expected: FAIL on the new integration assertions because `App.tsx`, `LobbyView.tsx`, and `AdminDashboard.tsx` are not wired yet.

- [ ] **Step 3: Wire `GinkgoLeavesBackground` and non-trapping foreground layering**

1. **`packages/client/src/components/LobbyView.tsx` (lines 103-122):**
   - Add `position: 'relative'` to `.lobby-container`'s inline `style` (do NOT add numeric `zIndex`).
2. **`packages/client/src/components/AdminDashboard.tsx` (lines 225-234 and 388-397):**
   - Change `backgroundColor: '#0b1d14'` to `backgroundColor: 'transparent'` and add `position: 'relative'` on both the unauthenticated login `<section>` and the authenticated dashboard `<section>` (do NOT add numeric `zIndex`).
3. **`packages/client/src/App.tsx`:**
   - Import `{ GinkgoLeavesBackground } from './components/GinkgoLeavesBackground'`.
   - On `<main>` (line 1482): add `position: 'relative'` to inline style (do NOT add numeric `zIndex` or `isolation`).
   - Render `{(activeView === 'lobby' || activeView === 'admin') && <GinkgoLeavesBackground variant="lobby" />}` as the **very first child** inside `<main>`.
   - Render `<GinkgoLeavesBackground variant="table" />` as the **very first child** inside `.mahjong-table` (line 1880, before `currentNudge` toast).
   - Add `position: 'relative'` (with NO numeric `zIndex`) to the three in-flow table layout rows inside `.mahjong-table`:
     - Top Opponent wrapper `<div>` (around line 1968)
     - `.table-middle-row` `<div>` (around line 1993)
     - Bottom player action-bar + `HandView` wrapper `<div>` (around line 2140; `.spectator-bottom-area` at line 2097 already has `position: 'relative'`).

- [ ] **Step 4: Run full test suite and production build to verify zero regressions**

Run: `npx vitest run packages/client/test/GinkgoLeavesBackground.test.tsx`
Expected: PASS (all tests in `GinkgoLeavesBackground.test.tsx`).

Run: `npm test`
Expected: PASS (all 29 test files, 349+ tests passing, zero failures).

Run: `npm run build`
Expected: PASS (clean TypeScript compilation and Vite production bundle).

- [ ] **Step 5: Commit Task 2**

```powershell
git add packages/client/src/App.tsx packages/client/src/components/LobbyView.tsx packages/client/src/components/AdminDashboard.tsx packages/client/test/GinkgoLeavesBackground.test.tsx
git commit -m "feat: mount falling ginkgo leaves behind all lobby, admin, and table objects"
```
