# Falling Ginkgo Biloba Leaves Background — Design Spec

**Date:** 2026-12-03  
**Size:** Small change (frontend-only visual enhancement)

## Intent & Why
Replace the plain flat green background in MaciokPro with subtle, atmospheric falling golden Ginkgo biloba leaves (银杏叶) that elevate the Chinese Mahjong parlor ambiance without hurting tile readability, performance, or touch interaction.

## Goals, Non-Goals & Anti-Goals
- **Goals:**
  - Adaptive intensity (**Option A**, chosen by user):
    - **Lobby & `/admin`:** Lively, warm golden drifting leaves (~14 on desktop, ~8 on mobile, opacity `0.25–0.45`, gentle varying sizes, slow fall + horizontal sway + soft rotation).
    - **In-Game Table:** Very calm, subtle ambient leaves (~7 on desktop, ~5 on mobile, opacity `0.10–0.18`) so Mahjong tiles, discard pool, and Wan numerals stay 100% legible.
  - **Strict behind-all-objects layering:** Leaves sit directly on top of the dark green background / table felt and strictly behind EVERY UI object (cards, tiles, discard pool, opponent panels, hand rack, buttons, modals, popups, header).
  - Pure GPU-composited CSS animations (`translate3d` + `rotate`), zero JS animation loops, zero scrollbars (`100dvh`), and `prefers-reduced-motion: reduce` support.
- **Non-Goals:**
  - No settings toggle or weather switcher.
  - No backend/server changes or canvas/WebGL physics engine.
- **Anti-Goals:**
  - Never cover or cross over any Mahjong tile, button, card, or text.
  - Never trap `position: fixed` modals/popups (`VictoryModal`, `ClaimOverlay`, `OpponentView` peek/meld popups) behind `<header>` or sibling rows.
  - Never use emojis for leaves; use a crisp custom vector SVG Ginkgo biloba fan leaf.

## Constraints
- Desktop + Mobile Vertical (`max-width: 640px`), `100dvh` with zero scrollbars.
- `pointer-events: none` and `aria-hidden="true"` so clicks, touch drag-and-drop, and screen readers are untouched.
- Deterministic leaf positions/timings (no `Math.random()` during render) so React renders and unit tests are deterministic.
- Warm parlor gold palette (`#eab308`, `#d97706`, `#f59e0b`) matching MaciokPro brass accents.

## Approaches Considered
1. **Option A — Adaptive Intensity (Selected by User):** Distinct `lobby` (lively) and `table` (very subtle) intensities using pure CSS-animated SVG leaves behind all foreground elements. Best balance of parlor atmosphere and in-game tile clarity.
2. **Option B — Lobby Only:** Leaves only in Lobby, plain felt in-game. Dropped because the user wants subtle movement on the game table too.
3. **Option C — Interactive Canvas / Physics Particles:** Higher CPU/battery cost on mobile and unnecessary complexity for a subtle background layer. Dropped in favor of lightweight GPU CSS animations.

## Layering Architecture (Guaranteed Behind All Objects)
To keep leaves visible on top of opaque green felt while NEVER covering tiles or trapping `position: fixed` popups:
- **In-Game Table (`.mahjong-table`):**
  1. `.mahjong-table` paints its green felt background first.
  2. `<GinkgoLeavesBackground variant="table" />` renders as the **first DOM child** with `position: absolute; inset: 0; z-index: 0; pointer-events: none; overflow: hidden;` (isolating all transformed leaves inside its own `z-index: 0` stacking context).
  3. The three table layout rows (top opponent, middle row, bottom hand/spectator area) receive `position: relative` **with `z-index: auto`** (no numeric `z-index`). Because they follow `.ginkgo-backdrop` in DOM order, they paint strictly **on top** of the leaves, while `z-index: auto` ensures none of them creates a stacking context that could trap `OpponentView` popups, `ClaimOverlay`, or `VictoryModal`.
- **Lobby & `/admin` (`<main>`):**
  1. `.app-container` paints `#0b1d14`.
  2. `<main>` gets `position: relative`, and renders `<GinkgoLeavesBackground variant="lobby" />` as the **first DOM child** when `activeView === 'lobby' || activeView === 'admin'` (`z-index: 0`).
  3. `LobbyView` root (`.lobby-container`) gets `position: relative` (already transparent background); `AdminDashboard` `<section>` gets `position: relative; backgroundColor: 'transparent'` so leaves drift behind the login card and lobby monitor table without covering any text or controls.

## Builder Calls
- Exact SVG path geometry for the fan-shaped Ginkgo biloba leaf (cleft + radiating veins) and exact deterministic coordinate/duration table (e.g., 14s–26s fall durations with negative `animation-delay` so leaves are already mid-flight on page load).
- Component files: `packages/client/src/components/GinkgoLeavesBackground.tsx`, CSS rules/keyframes in `packages/client/src/index.css`, wiring in `App.tsx`, `LobbyView.tsx`, and `AdminDashboard.tsx`, plus unit & integration tests in `packages/client/test/GinkgoLeavesBackground.test.tsx`.
